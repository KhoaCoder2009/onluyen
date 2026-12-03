import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { parseJson, query, queryOne, toBool } from "@/lib/db";
import { computeEffectiveExamStatus } from "@/lib/exams/lifecycle";
import {
  buildSafeResultReview,
  canStudentViewAnswerKey,
  canStudentViewResultScore,
} from "@/lib/security/sanitizer";
import type {
  AnswerData,
  AnswerReviewPolicy,
  ExamStatus,
  QuestionBreakdownItem,
  ResultPolicy,
  SnapshotQuestion,
} from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  const session = await queryOne<{
    id: string;
    exam_id: string;
    student_id: string;
    student_name: string;
    student_code: string | null;
    started_at: string;
    submitted_at: string | null;
    status: string;
    assigned_exam_snapshot: string;
    exam_title: string;
    subject_name: string;
    result_policy: ResultPolicy;
    answer_review_policy: AnswerReviewPolicy;
    exam_end_at: string | null;
    exam_status: ExamStatus;
  }>(
    `SELECT es.*, p.full_name AS student_name, p.student_code,
            e.title AS exam_title, s.name AS subject_name,
            e.result_policy, e.answer_review_policy, e.exam_end_at, e.status AS exam_status
     FROM exam_sessions es
     INNER JOIN profiles p ON p.id = es.student_id
     INNER JOIN exams e ON e.id = es.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     WHERE es.id = $1`,
    [sessionId]
  );

  if (!session) {
    return NextResponse.json({ error: "Không tìm thấy phiên bài làm." }, { status: 404 });
  }
  if (session.student_id !== auth.user.id && auth.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Bạn không có quyền xem kết quả này." }, { status: 403 });
  }

  const result = await queryOne<{
    id: string;
    automatic_score: number;
    manual_score: number;
    total_score: number;
    max_score: number;
    correct_count: number;
    incorrect_count: number;
    partial_count: number;
    unanswered_count: number;
    essay_count: number;
    question_breakdown: string;
    grading_status: string;
    is_published: unknown;
    graded_at: string | null;
  }>(`SELECT * FROM results WHERE session_id = $1`, [sessionId]);

  if (!result) {
    return NextResponse.json(
      { error: "Bài thi chưa được nộp hoặc chưa hoàn tất chấm điểm." },
      { status: 404 }
    );
  }

  const isAdmin = auth.user.role === "ADMIN";
  const effectiveExamStatus = computeEffectiveExamStatus({
    status: session.exam_status,
    exam_start_at: null,
    exam_end_at: session.exam_end_at,
  });

  const scoreGate = isAdmin
    ? { allowed: true, reason: null }
    : canStudentViewResultScore({
        resultPolicy: session.result_policy,
        gradingStatus: result.grading_status,
        isPublished: toBool(result.is_published),
        examEndAt: session.exam_end_at,
        examStatus: effectiveExamStatus,
      });

  const reviewGate = isAdmin
    ? { canReviewQuestions: true, canSeeCorrectAnswer: true, canSeeExplanation: true }
    : canStudentViewAnswerKey({
        answerReviewPolicy: session.answer_review_policy,
        resultAllowed: scoreGate.allowed,
        gradingStatus: result.grading_status,
        examEndAt: session.exam_end_at,
        examStatus: effectiveExamStatus,
      });

  const questions = parseJson<SnapshotQuestion[]>(session.assigned_exam_snapshot, []);
  const breakdown = parseJson<QuestionBreakdownItem[]>(result.question_breakdown, []);
  const ansRows = await query<{ question_id: string; answer_data: string | null }>(
    `SELECT question_id, answer_data FROM answers WHERE session_id = $1`,
    [sessionId]
  );
  const ansMap = new Map(
    ansRows.map((a) => [a.question_id, parseJson<AnswerData | null>(a.answer_data, null)])
  );

  const reviewItems = buildSafeResultReview({
    questions,
    breakdown,
    answersByQuestionId: ansMap,
    canReviewQuestions: reviewGate.canReviewQuestions,
    canSeeCorrectAnswer: reviewGate.canSeeCorrectAnswer,
    canSeeExplanation: reviewGate.canSeeExplanation,
    showScore: scoreGate.allowed,
  });

  const durationSeconds =
    session.submitted_at && session.started_at
      ? Math.max(
          0,
          Math.round(
            (new Date(session.submitted_at).getTime() - new Date(session.started_at).getTime()) /
              1000
          )
        )
      : 0;

  return NextResponse.json({
    meta: {
      sessionId: session.id,
      examId: session.exam_id,
      examTitle: session.exam_title,
      subjectName: session.subject_name,
      studentName: session.student_name,
      studentCode: session.student_code,
      startedAt: session.started_at,
      submittedAt: session.submitted_at,
      durationSeconds,
      totalQuestions: questions.length,
    },
    access: {
      canViewScore: scoreGate.allowed,
      blockedReason: scoreGate.reason,
      canReviewQuestions: reviewGate.canReviewQuestions,
      canSeeCorrectAnswer: reviewGate.canSeeCorrectAnswer,
      canSeeExplanation: reviewGate.canSeeExplanation,
    },
    score: scoreGate.allowed
      ? {
          automaticScore: Number(result.automatic_score),
          manualScore: Number(result.manual_score),
          totalScore: Number(result.total_score),
          maxScore: Number(result.max_score),
          correctCount: Number(result.correct_count),
          incorrectCount: Number(result.incorrect_count),
          partialCount: Number(result.partial_count),
          unansweredCount: Number(result.unanswered_count),
          essayCount: Number(result.essay_count),
          gradingStatus: result.grading_status,
        }
      : null,
    reviewItems,
  });
}

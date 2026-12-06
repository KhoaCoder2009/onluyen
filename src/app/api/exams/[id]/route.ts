import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getOrLoad, isFreshRequest } from "@/lib/cache";
import { query, queryOne, toBool } from "@/lib/db";
import { checkStudentExamEligibility, computeEffectiveExamStatus, type ExamRow } from "@/lib/exams/lifecycle";
import { canStudentViewResultScore } from "@/lib/security/sanitizer";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const fresh = isFreshRequest(request);

  const [user, exam] = await Promise.all([
    getCurrentUser(),
    getOrLoad(
      `exam_detail:${id}`,
      15_000,
      () =>
        queryOne<
          ExamRow & { subject_name: string; subject_slug: string; question_count: number }
        >(
          `SELECT e.*, s.name AS subject_name, s.slug AS subject_slug,
                  COALESCE(eqc.cnt, 0) AS question_count
           FROM exams e
           INNER JOIN subjects s ON s.id = e.subject_id
           LEFT JOIN (
             SELECT exam_id, COUNT(*) AS cnt
             FROM exam_questions
             WHERE exam_id = $1
             GROUP BY exam_id
           ) eqc ON eqc.exam_id = e.id
           WHERE e.id = $1`,
          [id]
        ),
      fresh
    ),
  ]);

  if (!exam || (exam.status === "DRAFT" && user?.role !== "ADMIN")) {
    return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
  }

  const [eligibility, rawAttempts] = await Promise.all([
    checkStudentExamEligibility(exam, user, null),
    user
      ? query<{
          session_id: string;
          attempt_number: number;
          status: string;
          started_at: string;
          submitted_at: string | null;
          total_score: number | null;
          max_score: number | null;
          grading_status: string | null;
          is_published: unknown;
        }>(
          `SELECT es.id AS session_id, es.attempt_number, es.status, es.started_at, es.submitted_at,
                  r.total_score, r.max_score, r.grading_status, r.is_published
           FROM exam_sessions es
           LEFT JOIN results r ON r.session_id = es.id
           WHERE es.exam_id = $1 AND es.student_id = $2
           ORDER BY es.attempt_number DESC`,
          [exam.id, user.id]
        )
      : Promise.resolve([]),
  ]);

  const effectiveExamStatus = computeEffectiveExamStatus(exam);
  const myAttempts = rawAttempts.map((a) => {
    const canView =
      a.total_score !== null &&
      canStudentViewResultScore({
        resultPolicy: exam.result_policy,
        gradingStatus: a.grading_status || "AUTO_GRADED",
        isPublished: a.is_published !== undefined ? toBool(a.is_published) : true,
        examEndAt: exam.exam_end_at,
        examStatus: effectiveExamStatus,
      }).allowed;

    return {
      sessionId: a.session_id,
      attemptNumber: Number(a.attempt_number),
      status: a.status,
      startedAt: a.started_at,
      submittedAt: a.submitted_at,
      totalScore: canView ? Number(a.total_score) : null,
      maxScore: canView ? Number(a.max_score) : null,
      gradingStatus: a.grading_status,
      canViewResult: canView,
    };
  });

  return NextResponse.json({
    exam: {
      id: exam.id,
      title: exam.title,
      subjectId: exam.subject_id,
      subjectName: exam.subject_name,
      subjectSlug: exam.subject_slug,
      grade: exam.grade,
      examType: exam.exam_type,
      description: exam.description,
      rules: exam.rules,
      durationMinutes: Number(exam.duration_minutes),
      totalPoints: Number(exam.total_points),
      attemptLimit: Number(exam.attempt_limit),
      resultPolicy: exam.result_policy,
      answerReviewPolicy: exam.answer_review_policy,
      lateJoinPolicy: exam.late_join_policy,
      accessMode: exam.access_mode,
      examStartAt: exam.exam_start_at,
      examEndAt: exam.exam_end_at,
      questionCount: Number(exam.question_count ?? 0),
    },
    eligibility,
    myAttempts,
  });
}

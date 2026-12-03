import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { newId, nowIso, parseJson, query, queryOne, toJsonParam, withTransaction } from "@/lib/db";
import { gradeSession } from "@/lib/grading/engine";
import { createNotification } from "@/lib/notifications";
import { logAuditEvent } from "@/lib/audit";
import type { AnswerData, SnapshotQuestion } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  const session = await queryOne<{
    id: string;
    exam_id: string;
    exam_title: string;
    subject_name: string;
    student_id: string;
    student_name: string;
    student_code: string | null;
    class_name: string | null;
    submitted_at: string | null;
    assigned_exam_snapshot: string;
  }>(
    `SELECT es.id, es.exam_id, e.title AS exam_title, s.name AS subject_name,
            es.student_id, p.full_name AS student_name, p.student_code, p.class_name,
            es.submitted_at, es.assigned_exam_snapshot
     FROM exam_sessions es
     INNER JOIN exams e ON e.id = es.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     INNER JOIN profiles p ON p.id = es.student_id
     WHERE es.id = $1`,
    [sessionId]
  );

  if (!session) {
    return NextResponse.json({ error: "Không tìm thấy phiên bài làm." }, { status: 404 });
  }

  const questions = parseJson<SnapshotQuestion[]>(session.assigned_exam_snapshot, []).filter(
    (q) => q.questionType === "ESSAY"
  );

  const answersRows = await query<{ question_id: string; answer_data: string | null }>(
    `SELECT question_id, answer_data FROM answers WHERE session_id = $1`,
    [sessionId]
  );
  const answerMap = new Map(
    answersRows.map((a) => [a.question_id, parseJson<AnswerData | null>(a.answer_data, null)])
  );

  const grades = await query<{
    id: string;
    question_id: string;
    score: number;
    max_score: number;
    feedback: string | null;
    updated_at: string;
  }>(`SELECT * FROM manual_grades WHERE session_id = $1`, [sessionId]);
  const gradeMap = new Map(grades.map((g) => [g.question_id, g]));

  const history = await query<{
    id: string;
    question_id: string;
    grader_name: string | null;
    previous_score: number | null;
    new_score: number;
    previous_feedback: string | null;
    new_feedback: string | null;
    reason: string | null;
    created_at: string;
  }>(
    `SELECT h.id, h.question_id, p.full_name AS grader_name, h.previous_score, h.new_score,
            h.previous_feedback, h.new_feedback, h.reason, h.created_at
     FROM manual_grade_history h
     LEFT JOIN profiles p ON p.id = h.grader_id
     WHERE h.session_id = $1
     ORDER BY h.created_at DESC`,
    [sessionId]
  );

  return NextResponse.json({
    session: {
      id: session.id,
      examTitle: session.exam_title,
      subjectName: session.subject_name,
      studentName: session.student_name,
      studentCode: session.student_code,
      className: session.class_name,
      submittedAt: session.submitted_at,
    },
    essayQuestions: questions.map((q) => {
      const ans = answerMap.get(q.questionId) as { text?: string } | null;
      const g = gradeMap.get(q.questionId);
      return {
        questionId: q.questionId,
        orderIndex: q.orderIndex,
        content: q.content,
        media: q.media,
        rubric: q.gradingConfig?.rubric || null,
        maxScore: q.points,
        studentText: ans?.text || "",
        currentScore: g ? Number(g.score) : null,
        currentFeedback: g?.feedback ?? "",
      };
    }),
    history,
  });
}

const gradeSchema = z.object({
  grades: z
    .array(
      z.object({
        questionId: z.string().min(1),
        score: z.number().min(0),
        feedback: z.string().nullable().optional(),
      })
    )
    .min(1),
  reason: z.string().trim().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  const body = await request.json();
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu chấm điểm không hợp lệ." }, { status: 400 });
  }

  try {
    const res = await withTransaction(async (tx) => {
      const session = await tx.queryOne<{
        id: string;
        exam_id: string;
        student_id: string;
        exam_title: string;
        rounding_precision: number;
        assigned_exam_snapshot: string;
      }>(
        `SELECT es.id, es.exam_id, es.student_id, e.title AS exam_title, e.rounding_precision, es.assigned_exam_snapshot
         FROM exam_sessions es
         INNER JOIN exams e ON e.id = es.exam_id
         WHERE es.id = $1`,
        [sessionId]
      );
      if (!session) throw new Error("Không tìm thấy phiên làm bài.");

      const questions = parseJson<SnapshotQuestion[]>(session.assigned_exam_snapshot, []);
      const qById = new Map(questions.map((q) => [q.questionId, q]));
      const now = nowIso();

      for (const item of parsed.data.grades) {
        const q = qById.get(item.questionId);
        if (!q || q.questionType !== "ESSAY") {
          throw new Error(`Câu hỏi ${item.questionId} không phải câu tự luận thuộc đề này.`);
        }
        if (item.score < 0 || item.score > q.points + 1e-6) {
          throw new Error(`Điểm câu ${q.orderIndex} phải nằm trong khoảng 0 đến ${q.points}.`);
        }

        const existing = await tx.queryOne<{
          id: string;
          score: number;
          feedback: string | null;
        }>(
          `SELECT id, score, feedback FROM manual_grades WHERE session_id = $1 AND question_id = $2`,
          [sessionId, item.questionId]
        );

        let mgId = existing?.id;
        if (existing) {
          await tx.execute(
            `UPDATE manual_grades
             SET grader_id = $1, score = $2, max_score = $3, feedback = $4, updated_at = $5
             WHERE id = $6`,
            [auth.user.id, item.score, q.points, item.feedback ?? null, now, existing.id]
          );
        } else {
          mgId = newId();
          await tx.execute(
            `INSERT INTO manual_grades (id, session_id, question_id, grader_id, score, max_score, feedback, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [mgId, sessionId, item.questionId, auth.user.id, item.score, q.points, item.feedback ?? null, now, now]
          );
        }

        await tx.execute(
          `INSERT INTO manual_grade_history
           (id, manual_grade_id, session_id, question_id, grader_id, previous_score, new_score,
            previous_feedback, new_feedback, reason, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            newId(),
            mgId,
            sessionId,
            item.questionId,
            auth.user.id,
            existing ? Number(existing.score) : null,
            item.score,
            existing?.feedback ?? null,
            item.feedback ?? null,
            parsed.data.reason || (existing ? "Chấm lại câu tự luận" : "Chấm lần đầu"),
            now,
          ]
        );
      }

      const ansRows = await tx.query<{ question_id: string; answer_data: string | null }>(
        `SELECT question_id, answer_data FROM answers WHERE session_id = $1`,
        [sessionId]
      );
      const allManualRows = await tx.query<{
        question_id: string;
        score: number;
        feedback: string | null;
      }>(`SELECT question_id, score, feedback FROM manual_grades WHERE session_id = $1`, [sessionId]);

      const ansMap = new Map(
        ansRows.map((a) => [a.question_id, parseJson<AnswerData | null>(a.answer_data, null)])
      );
      const manualMap = new Map(
        allManualRows.map((m) => [m.question_id, { score: Number(m.score), feedback: m.feedback }])
      );

      const graded = gradeSession({
        questions,
        answersByQuestionId: ansMap,
        manualGradesByQuestionId: manualMap,
        roundingPrecision: Number(session.rounding_precision ?? 2),
      });

      await tx.execute(
        `UPDATE results
         SET automatic_score = $1, manual_score = $2, total_score = $3, max_score = $4,
             correct_count = $5, incorrect_count = $6, partial_count = $7,
             unanswered_count = $8, essay_count = $9, question_breakdown = $10,
             grading_status = $11, graded_at = $12, updated_at = $13
         WHERE session_id = $14`,
        [
          graded.automaticScore,
          graded.manualScore,
          graded.totalScore,
          graded.maxScore,
          graded.correctCount,
          graded.incorrectCount,
          graded.partialCount,
          graded.unansweredCount,
          graded.essayCount,
          toJsonParam(graded.breakdown),
          graded.gradingStatus,
          now,
          now,
          sessionId,
        ]
      );

      return {
        studentId: session.student_id,
        examTitle: session.exam_title,
        graded,
      };
    });

    await createNotification({
      userId: res.studentId,
      type: "ESSAY_GRADED",
      title: `Đã có điểm chấm tự luận: ${res.examTitle}`,
      content: `Tổng điểm bài thi hiện tại của bạn là ${res.graded.totalScore}/${res.graded.maxScore}.`,
      linkUrl: `/exam/${sessionId}/result`,
    });

    await logAuditEvent({
      actorId: auth.user.id,
      action: "ESSAY_GRADED",
      entityType: "exam_session",
      entityId: sessionId,
      metadata: { totalScore: res.graded.totalScore, status: res.graded.gradingStatus },
    });

    return NextResponse.json({
      totalScore: res.graded.totalScore,
      manualScore: res.graded.manualScore,
      gradingStatus: res.graded.gradingStatus,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể lưu điểm chấm tự luận." },
      { status: 400 }
    );
  }
}

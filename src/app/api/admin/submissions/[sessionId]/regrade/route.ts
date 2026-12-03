import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { nowIso, parseJson, toJsonParam, withTransaction } from "@/lib/db";
import { gradeSession } from "@/lib/grading/engine";
import { logAuditEvent } from "@/lib/audit";
import type { AnswerData, SnapshotQuestion } from "@/lib/types";

export async function POST(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;

  const output = await withTransaction(async (tx) => {
    const session = await tx.queryOne<{
      id: string;
      exam_id: string;
      student_id: string;
      assigned_exam_snapshot: string;
      rounding_precision: number;
    }>(
      `SELECT es.id, es.exam_id, es.student_id, es.assigned_exam_snapshot, e.rounding_precision
       FROM exam_sessions es
       INNER JOIN exams e ON e.id = es.exam_id
       WHERE es.id = $1`,
      [sessionId]
    );
    if (!session) throw new Error("Không tìm thấy bài làm.");

    const questions = parseJson<SnapshotQuestion[]>(session.assigned_exam_snapshot, []);
    const ansRows = await tx.query<{ question_id: string; answer_data: string | null }>(
      `SELECT question_id, answer_data FROM answers WHERE session_id = $1`,
      [sessionId]
    );
    const manualRows = await tx.query<{
      question_id: string;
      score: number;
      feedback: string | null;
    }>(`SELECT question_id, score, feedback FROM manual_grades WHERE session_id = $1`, [sessionId]);

    const ansMap = new Map(
      ansRows.map((a) => [a.question_id, parseJson<AnswerData | null>(a.answer_data, null)])
    );
    const manualMap = new Map(
      manualRows.map((m) => [m.question_id, { score: Number(m.score), feedback: m.feedback }])
    );

    const graded = gradeSession({
      questions,
      answersByQuestionId: ansMap,
      manualGradesByQuestionId: manualMap,
      roundingPrecision: Number(session.rounding_precision ?? 2),
    });

    const now = nowIso();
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

    return graded;
  });

  await logAuditEvent({
    actorId: auth.user.id,
    action: "SUBMISSION_REGRADED",
    entityType: "exam_session",
    entityId: sessionId,
    metadata: { totalScore: output.totalScore },
  });

  return NextResponse.json({ result: output });
}

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { invalidateCachePrefixes } from "@/lib/cache";
import { parseJson, query, queryOne, withTransaction } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";
import type { AnswerData, QuestionBreakdownItem, SnapshotQuestion } from "@/lib/types";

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
    student_email: string;
    class_name: string | null;
    attempt_number: number;
    started_at: string;
    expires_at: string;
    submitted_at: string | null;
    status: string;
    assigned_exam_snapshot: string;
  }>(
    `SELECT es.*, e.title AS exam_title, s.name AS subject_name,
            p.full_name AS student_name, p.student_code, p.email AS student_email, p.class_name
     FROM exam_sessions es
     INNER JOIN exams e ON e.id = es.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     INNER JOIN profiles p ON p.id = es.student_id
     WHERE es.id = $1`,
    [sessionId]
  );

  if (!session) {
    return NextResponse.json({ error: "Không tìm thấy bài làm." }, { status: 404 });
  }

  const questions = parseJson<SnapshotQuestion[]>(session.assigned_exam_snapshot, []);
  const answersRows = await query<{
    question_id: string;
    answer_data: string | null;
    is_marked: unknown;
    saved_at: string;
  }>(`SELECT question_id, answer_data, is_marked, saved_at FROM answers WHERE session_id = $1`, [
    sessionId,
  ]);
  const result = await queryOne<Record<string, unknown>>(
    `SELECT * FROM results WHERE session_id = $1`,
    [sessionId]
  );
  const events = await query<{
    id: string;
    event_type: string;
    metadata: string | null;
    created_at: string;
  }>(`SELECT id, event_type, metadata, created_at FROM exam_events WHERE session_id = $1 ORDER BY created_at ASC`, [
    sessionId,
  ]);

  const answerMap = new Map(
    answersRows.map((a) => [a.question_id, parseJson<AnswerData | null>(a.answer_data, null)])
  );
  const breakdown = result
    ? parseJson<QuestionBreakdownItem[]>(result.question_breakdown, [])
    : [];
  const breakdownMap = new Map(breakdown.map((b) => [b.questionId, b]));

  return NextResponse.json({
    session: {
      id: session.id,
      examId: session.exam_id,
      examTitle: session.exam_title,
      subjectName: session.subject_name,
      studentName: session.student_name,
      studentCode: session.student_code,
      studentEmail: session.student_email,
      className: session.class_name,
      attemptNumber: session.attempt_number,
      startedAt: session.started_at,
      expiresAt: session.expires_at,
      submittedAt: session.submitted_at,
      status: session.status,
    },
    result: result
      ? {
          id: result.id,
          automaticScore: Number(result.automatic_score),
          manualScore: Number(result.manual_score),
          totalScore: Number(result.total_score),
          maxScore: Number(result.max_score),
          gradingStatus: result.grading_status,
        }
      : null,
    items: questions.map((q) => ({
      ...q,
      studentAnswer: answerMap.get(q.questionId) ?? null,
      breakdown: breakdownMap.get(q.questionId) ?? null,
    })),
    events: events.map((e) => ({
      ...e,
      metadata: parseJson(e.metadata, null),
    })),
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  const existing = await queryOne<{
    id: string;
    exam_id: string;
    student_id: string;
    attempt_number: number;
  }>(
    `SELECT id, exam_id, student_id, attempt_number FROM exam_sessions WHERE id = $1`,
    [sessionId]
  );

  if (!existing) {
    return NextResponse.json({ error: "Không tìm thấy bài làm." }, { status: 404 });
  }

  await withTransaction(async (tx) => {
    await tx.execute(`DELETE FROM answers WHERE session_id = $1`, [sessionId]);
    await tx.execute(`DELETE FROM manual_grades WHERE session_id = $1`, [sessionId]);
    await tx.execute(`DELETE FROM exam_events WHERE session_id = $1`, [sessionId]);
    await tx.execute(`DELETE FROM results WHERE session_id = $1`, [sessionId]);
    await tx.execute(`DELETE FROM exam_sessions WHERE id = $1`, [sessionId]);
  });

  await logAuditEvent({
    actorId: auth.user.id,
    action: "SUBMISSION_DELETED",
    entityType: "exam_session",
    entityId: sessionId,
    metadata: {
      examId: existing.exam_id,
      studentId: existing.student_id,
      attemptNumber: existing.attempt_number,
    },
  });

  invalidateCachePrefixes(["history:", "subject_detail:", "exam_detail:", "user_sessions:"]);

  return NextResponse.json({ deleted: true, sessionId });
}

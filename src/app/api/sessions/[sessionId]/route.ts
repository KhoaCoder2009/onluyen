import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { invalidateCachePrefixes } from "@/lib/cache";
import { parseJson, query, queryOne, toBool, withTransaction } from "@/lib/db";
import { submitExamSession } from "@/lib/exams/lifecycle";
import { sanitizeExamQuestionForStudent } from "@/lib/security/sanitizer";
import type { AnswerData, SessionStatus, SnapshotQuestion } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  type SessionDetailRow = {
    id: string;
    exam_id: string;
    student_id: string;
    attempt_number: number;
    started_at: string;
    expires_at: string;
    submitted_at: string | null;
    status: SessionStatus;
    assigned_exam_snapshot: string;
    exam_title: string;
    subject_name: string;
    show_question_points: unknown;
    attempt_limit: number;
  };
  const sessionSql = `SELECT es.*, e.title AS exam_title, s.name AS subject_name, e.show_question_points, e.attempt_limit
     FROM exam_sessions es
     INNER JOIN exams e ON e.id = es.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     WHERE es.id = $1`;

  let [session, answerRows] = await Promise.all([
    queryOne<SessionDetailRow>(sessionSql, [sessionId]),
    query<{
      question_id: string;
      answer_data: string | null;
      is_marked: unknown;
      client_seq: number;
      saved_at: string;
    }>(
      `SELECT question_id, answer_data, is_marked, client_seq, saved_at
       FROM answers
       WHERE session_id = $1`,
      [sessionId]
    ),
  ]);

  if (!session) {
    return NextResponse.json({ error: "Không tìm thấy phiên làm bài." }, { status: 404 });
  }

  // Strictly enforce session ownership (students cannot view other students' active sessions)
  if (session.student_id !== auth.user.id && auth.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Bạn không có quyền truy cập phiên thi này." }, { status: 403 });
  }

  // Server-authoritative timer expiration check
  if (session.status === "IN_PROGRESS" && Date.now() >= new Date(session.expires_at).getTime()) {
    await submitExamSession({ sessionId, trigger: "AUTO" });
    session = (await queryOne<SessionDetailRow>(sessionSql, [sessionId]))!;
  }

  const rawQuestions = parseJson<SnapshotQuestion[]>(session.assigned_exam_snapshot, []);
  const showPoints = toBool(session.show_question_points);

  // CRITICAL SECURITY: strict allowlist sanitizer ensures ZERO correct_answer or explanation leaks
  const questions = rawQuestions.map((q) => sanitizeExamQuestionForStudent(q, showPoints));

  const answers: Record<
    string,
    { answerData: AnswerData | null; isMarked: boolean; clientSeq: number; savedAt: string }
  > = {};
  for (const r of answerRows) {
    answers[r.question_id] = {
      answerData: parseJson<AnswerData | null>(r.answer_data, null),
      isMarked: toBool(r.is_marked),
      clientSeq: Number(r.client_seq ?? 0),
      savedAt: r.saved_at,
    };
  }

  return NextResponse.json({
    session: {
      id: session.id,
      examId: session.exam_id,
      examTitle: session.exam_title,
      subjectName: session.subject_name,
      attemptNumber: Number(session.attempt_number ?? 1),
      attemptLimit: Number(session.attempt_limit ?? 1),
      startedAt: session.started_at,
      expiresAt: session.expires_at,
      submittedAt: session.submitted_at,
      status: session.status,
      serverNow: new Date().toISOString(),
    },
    questions,
    answers,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  const session = await queryOne<{ id: string; exam_id: string; student_id: string }>(
    `SELECT id, exam_id, student_id FROM exam_sessions WHERE id = $1`,
    [sessionId]
  );

  if (!session) {
    return NextResponse.json({ error: "Không tìm thấy bài làm." }, { status: 404 });
  }
  if (session.student_id !== auth.user.id && auth.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Bạn không có quyền xóa bài làm này." }, { status: 403 });
  }

  await withTransaction(async (tx) => {
    await tx.execute(`DELETE FROM answers WHERE session_id = $1`, [sessionId]);
    await tx.execute(`DELETE FROM manual_grades WHERE session_id = $1`, [sessionId]);
    await tx.execute(`DELETE FROM exam_events WHERE session_id = $1`, [sessionId]);
    await tx.execute(`DELETE FROM results WHERE session_id = $1`, [sessionId]);
    await tx.execute(`DELETE FROM exam_sessions WHERE id = $1`, [sessionId]);
  });

  invalidateCachePrefixes(["history:", "subject_detail:", "exam_detail:", "user_sessions:"]);

  return NextResponse.json({
    deleted: true,
    sessionId,
    examId: session.exam_id,
  });
}

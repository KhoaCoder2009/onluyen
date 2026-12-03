import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { parseJson, query, queryOne, toBool } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ examId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { examId } = await context.params;
  const exam = await queryOne<{
    id: string;
    title: string;
    status: string;
    access_mode: string;
    exam_start_at: string | null;
    exam_end_at: string | null;
  }>(`SELECT id, title, status, access_mode, exam_start_at, exam_end_at FROM exams WHERE id = $1`, [
    examId,
  ]);
  if (!exam) {
    return NextResponse.json({ error: "Không tìm thấy kỳ thi." }, { status: 404 });
  }

  const sessions = await query<{
    id: string;
    student_id: string;
    student_name: string;
    student_code: string | null;
    class_name: string | null;
    attempt_number: number;
    started_at: string;
    expires_at: string;
    submitted_at: string | null;
    last_heartbeat_at: string;
    status: string;
    answered_count: number;
  }>(
    `SELECT es.id, es.student_id, p.full_name AS student_name, p.student_code, p.class_name,
            es.attempt_number, es.started_at, es.expires_at, es.submitted_at, es.last_heartbeat_at, es.status,
            (SELECT COUNT(*) FROM answers a WHERE a.session_id = es.id AND a.answer_data IS NOT NULL) AS answered_count
     FROM exam_sessions es
     INNER JOIN profiles p ON p.id = es.student_id
     WHERE es.exam_id = $1
     ORDER BY es.started_at DESC`,
    [examId]
  );

  const nowMs = Date.now();
  const mappedSessions = sessions.map((s) => {
    const expiresMs = new Date(s.expires_at).getTime();
    const hbMs = new Date(s.last_heartbeat_at).getTime();
    let liveState = s.status;
    if (s.status === "IN_PROGRESS") {
      if (nowMs > expiresMs) {
        liveState = "EXPIRED";
      } else if (nowMs - hbMs > 90 * 1000) {
        liveState = "DISCONNECTED";
      } else {
        liveState = "ACTIVE";
      }
    }
    return {
      ...s,
      answered_count: Number(s.answered_count ?? 0),
      liveState,
    };
  });

  const events = await query<{
    id: string;
    session_id: string;
    student_name: string;
    event_type: string;
    metadata: string | null;
    created_at: string;
  }>(
    `SELECT ev.id, ev.session_id, p.full_name AS student_name, ev.event_type, ev.metadata, ev.created_at
     FROM exam_events ev
     INNER JOIN exam_sessions es ON es.id = ev.session_id
     INNER JOIN profiles p ON p.id = es.student_id
     WHERE es.exam_id = $1
     ORDER BY ev.created_at DESC
     LIMIT 100`,
    [examId]
  );

  const accessCodes = await query<{
    id: string;
    code_hint: string;
    expires_at: string | null;
    max_uses: number | null;
    current_uses: number;
    is_active: unknown;
    created_at: string;
  }>(
    `SELECT id, code_hint, expires_at, max_uses, current_uses, is_active, created_at
     FROM exam_access_codes
     WHERE exam_id = $1
     ORDER BY created_at DESC`,
    [examId]
  );

  const enrollments = await query<{
    id: string;
    student_id: string | null;
    student_name: string | null;
    student_email: string | null;
    class_name: string | null;
    created_at: string;
  }>(
    `SELECT en.id, en.student_id, p.full_name AS student_name, p.email AS student_email,
            en.class_name, en.created_at
     FROM exam_enrollments en
     LEFT JOIN profiles p ON p.id = en.student_id
     WHERE en.exam_id = $1
     ORDER BY en.created_at DESC`,
    [examId]
  );

  return NextResponse.json({
    exam,
    sessions: mappedSessions,
    events: events.map((e) => ({
      ...e,
      metadata: parseJson(e.metadata, null),
    })),
    accessCodes: accessCodes.map((c) => ({
      ...c,
      is_active: toBool(c.is_active),
    })),
    enrollments,
  });
}

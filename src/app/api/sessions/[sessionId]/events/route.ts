import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { execute, newId, nowIso, queryOne, toJsonParam } from "@/lib/db";

const ALLOWED_EVENTS = new Set([
  "TAB_BLUR",
  "TAB_FOCUS",
  "PAGE_RELOAD",
  "OFFLINE",
  "ONLINE",
  "HEARTBEAT",
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  const session = await queryOne<{ id: string; student_id: string; status: string }>(
    `SELECT id, student_id, status FROM exam_sessions WHERE id = $1`,
    [sessionId]
  );
  if (!session || session.student_id !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const eventType = String(body?.eventType || "HEARTBEAT").toUpperCase();
  if (!ALLOWED_EVENTS.has(eventType)) {
    return NextResponse.json({ error: "Invalid eventType" }, { status: 400 });
  }

  const now = nowIso();
  await execute(
    `UPDATE exam_sessions SET last_heartbeat_at = $1 WHERE id = $2`,
    [now, sessionId]
  );

  if (eventType !== "HEARTBEAT") {
    await execute(
      `INSERT INTO exam_events (id, session_id, event_type, metadata, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [newId(), sessionId, eventType, toJsonParam(body?.metadata ?? null), now]
    );
  }

  return NextResponse.json({ ok: true, serverNow: now });
}

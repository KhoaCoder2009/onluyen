import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { queryOne } from "@/lib/db";
import { submitExamSession } from "@/lib/exams/lifecycle";

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  const session = await queryOne<{ id: string; student_id: string }>(
    `SELECT id, student_id FROM exam_sessions WHERE id = $1`,
    [sessionId]
  );
  if (!session) {
    return NextResponse.json({ error: "Không tìm thấy phiên thi." }, { status: 404 });
  }
  if (session.student_id !== auth.user.id && auth.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Bạn không có quyền nộp bài thi này." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const trigger = body?.trigger === "AUTO" ? "AUTO" : "MANUAL";
  const idempotencyKey = body?.idempotencyKey ? String(body.idempotencyKey) : null;

  try {
    const outcome = await submitExamSession({
      sessionId,
      trigger,
      idempotencyKey,
    });
    return NextResponse.json(outcome);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Nộp bài thất bại." },
      { status: 500 }
    );
  }
}

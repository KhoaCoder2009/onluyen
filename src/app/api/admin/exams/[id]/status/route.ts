import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, nowIso, queryOne } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

const schema = z.object({
  status: z.enum(["DRAFT", "SCHEDULED", "OPEN", "ENDED", "CLOSED", "CANCELLED"]),
  examEndAt: z.string().nullable().optional(),
  examStartAt: z.string().nullable().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await queryOne<{ id: string }>(`SELECT id FROM exams WHERE id = $1`, [id]);
  if (!existing) {
    return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Trạng thái không hợp lệ." }, { status: 400 });
  }

  await execute(
    `UPDATE exams
     SET status = $1,
         exam_start_at = COALESCE($2, exam_start_at),
         exam_end_at = COALESCE($3, exam_end_at),
         updated_at = $4
     WHERE id = $5`,
    [
      parsed.data.status,
      parsed.data.examStartAt ?? null,
      parsed.data.examEndAt ?? null,
      nowIso(),
      id,
    ]
  );

  await logAuditEvent({
    actorId: auth.user.id,
    action: "EXAM_STATUS_CHANGED",
    entityType: "exam",
    entityId: id,
    metadata: parsed.data,
  });

  return NextResponse.json({ success: true, status: parsed.data.status });
}

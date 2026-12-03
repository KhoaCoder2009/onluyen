import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, nowIso, queryOne } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  icon: z.string().trim().optional(),
  description: z.string().trim().max(400).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    const existing = await queryOne<{ id: string }>(`SELECT id FROM subjects WHERE id = $1`, [id]);
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy môn học." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await execute(
      `UPDATE subjects
       SET name = COALESCE($1, name),
           icon = COALESCE($2, icon),
           description = COALESCE($3, description),
           sort_order = COALESCE($4, sort_order),
           is_active = COALESCE($5, is_active),
           updated_at = $6
       WHERE id = $7`,
      [
        d.name ?? null,
        d.icon ?? null,
        d.description ?? null,
        d.sortOrder ?? null,
        d.isActive === undefined ? null : d.isActive,
        nowIso(),
        id,
      ]
    );

    await logAuditEvent({
      actorId: auth.user.id,
      action: "SUBJECT_UPDATED",
      entityType: "subject",
      entityId: id,
      metadata: d as Record<string, unknown>,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("PATCH /api/admin/subjects/[id] error:", err);
    return NextResponse.json({ error: "Không thể cập nhật môn học." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  // Never delete subject if linked to exams or questions
  const usedInExams = await queryOne<{ id: string }>(
    `SELECT id FROM exams WHERE subject_id = $1 LIMIT 1`,
    [id]
  );
  const usedInQuestions = await queryOne<{ id: string }>(
    `SELECT id FROM questions WHERE subject_id = $1 LIMIT 1`,
    [id]
  );
  if (usedInExams || usedInQuestions) {
    return NextResponse.json(
      {
        error:
          "Không thể xóa môn học đã có câu hỏi hoặc đề thi liên kết. Hãy dùng nút Tạm ẩn môn để giữ nguyên dữ liệu lịch sử.",
      },
      { status: 409 }
    );
  }

  await execute(`DELETE FROM question_banks WHERE subject_id = $1`, [id]);
  await execute(`DELETE FROM subjects WHERE id = $1`, [id]);
  return NextResponse.json({ success: true });
}

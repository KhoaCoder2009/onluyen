import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, newId, nowIso, queryOne } from "@/lib/db";
import { hashAccessCode } from "@/lib/auth/password";

const createSchema = z.object({
  code: z.string().trim().min(4, "Mã dự thi tối thiểu 4 ký tự.").max(32),
  expiresAt: z.string().nullable().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ examId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { examId } = await context.params;
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Mã dự thi không hợp lệ." },
      { status: 400 }
    );
  }

  const raw = parsed.data.code.toUpperCase();
  const codeHash = hashAccessCode(raw);
  const dup = await queryOne<{ id: string }>(
    `SELECT id FROM exam_access_codes WHERE code_hash = $1`,
    [codeHash]
  );
  if (dup) {
    return NextResponse.json({ error: "Mã dự thi này đã tồn tại trên hệ thống." }, { status: 409 });
  }

  const codeHint = raw.slice(0, 3) + "*".repeat(Math.max(2, raw.length - 3));
  const id = newId();
  await execute(
    `INSERT INTO exam_access_codes (id, exam_id, code_hash, code_hint, expires_at, max_uses, current_uses, is_active, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9)`,
    [
      id,
      examId,
      codeHash,
      codeHint,
      parsed.data.expiresAt || null,
      parsed.data.maxUses ?? null,
      true,
      auth.user.id,
      nowIso(),
    ]
  );

  return NextResponse.json({ id, codeHint, rawCode: raw }, { status: 201 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ examId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { examId } = await context.params;
  const body = await request.json();
  if (!body.codeId) {
    return NextResponse.json({ error: "Thiếu codeId." }, { status: 400 });
  }

  await execute(
    `UPDATE exam_access_codes SET is_active = $1 WHERE id = $2 AND exam_id = $3`,
    [Boolean(body.isActive), body.codeId, examId]
  );
  return NextResponse.json({ success: true });
}

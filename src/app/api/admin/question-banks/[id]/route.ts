import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, nowIso } from "@/lib/db";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  await execute(
    `UPDATE question_banks
     SET name = COALESCE($1, name),
         grade = COALESCE($2, grade),
         description = COALESCE($3, description),
         updated_at = $4
     WHERE id = $5`,
    [body.name ?? null, body.grade ?? null, body.description ?? null, nowIso(), id]
  );
  return NextResponse.json({ success: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  await execute(`DELETE FROM question_banks WHERE id = $1`, [id]);
  return NextResponse.json({ success: true });
}

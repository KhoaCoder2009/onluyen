import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { execute } from "@/lib/db";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  await execute(
    `UPDATE notifications SET is_read = $1 WHERE id = $2 AND user_id = $3`,
    [true, id, auth.user.id]
  );
  return NextResponse.json({ success: true });
}

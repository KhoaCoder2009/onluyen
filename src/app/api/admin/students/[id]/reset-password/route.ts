import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, nowIso } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllUserSessions } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";

const schema = z.object({
  newPassword: z.string().min(6, "Mật khẩu mới tối thiểu 6 ký tự."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Mật khẩu không hợp lệ." },
      { status: 400 }
    );
  }

  const hash = await hashPassword(parsed.data.newPassword);
  await execute(
    `UPDATE profiles
     SET password_hash = $1, failed_login_attempts = 0, locked_until = NULL, updated_at = $2
     WHERE id = $3 AND role = 'STUDENT'`,
    [hash, nowIso(), id]
  );
  await revokeAllUserSessions(id);

  await logAuditEvent({
    actorId: auth.user.id,
    action: "STUDENT_PASSWORD_RESET",
    entityType: "profile",
    entityId: id,
  });

  return NextResponse.json({ success: true });
}

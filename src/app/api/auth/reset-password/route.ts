import { NextResponse } from "next/server";
import { z } from "zod";
import { nowIso, queryOne, withTransaction } from "@/lib/db";
import { hashPassword, sha256Hex } from "@/lib/auth/password";

const schema = z.object({
  token: z.string().min(10, "Mã đặt lại mật khẩu không hợp lệ."),
  newPassword: z.string().min(6, "Mật khẩu mới phải có ít nhất 6 ký tự.").max(100),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const tokenHash = sha256Hex(parsed.data.token.trim());
    const tokenRow = await queryOne<{
      id: string;
      user_id: string;
      expires_at: string;
      used_at: string | null;
    }>(
      `SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = $1`,
      [tokenHash]
    );

    if (!tokenRow || tokenRow.used_at || new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    const now = nowIso();

    await withTransaction(async (tx) => {
      await tx.execute(
        `UPDATE password_reset_tokens SET used_at = $1 WHERE id = $2`,
        [now, tokenRow.id]
      );
      await tx.execute(
        `UPDATE profiles
         SET password_hash = $1, failed_login_attempts = 0, locked_until = NULL, updated_at = $2
         WHERE id = $3`,
        [newHash, now, tokenRow.user_id]
      );
      await tx.execute(
        `UPDATE auth_sessions SET revoked_at = $1 WHERE user_id = $2 AND revoked_at IS NULL`,
        [now, tokenRow.user_id]
      );
    });

    return NextResponse.json({
      message: "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.",
    });
  } catch (err) {
    console.error("POST /api/auth/reset-password error:", err);
    return NextResponse.json({ error: "Không thể đặt lại mật khẩu." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, newId, nowIso, queryOne } from "@/lib/db";
import { generateSecureToken, sha256Hex } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập tài khoản hoặc email.")
    .max(120)
    .transform((v) => v.toLowerCase()),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`forgot:ip:${ip}`, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Quá nhiều yêu cầu đặt lại mật khẩu. Vui lòng thử lại sau." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Email không hợp lệ." },
        { status: 400 }
      );
    }

    const user = await queryOne<{ id: string; status: string }>(
      `SELECT id, status FROM profiles WHERE LOWER(email) = $1`,
      [parsed.data.email]
    );

    let devResetUrl: string | undefined;
    if (user && user.status === "ACTIVE") {
      const rawToken = generateSecureToken(24);
      const tokenHash = sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

      await execute(
        `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [newId(), user.id, tokenHash, expiresAt, nowIso()]
      );

      // In local dev without SMTP configured, expose reset link safely only for localhost testing
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const isLocalOrigin =
        appUrl.includes("localhost") || appUrl.includes("127.0.0.1");
      if (!process.env.SMTP_HOST && isLocalOrigin) {
        devResetUrl = `/reset-password?token=${rawToken}`;
        console.info(`[EXAMHUB Password Reset Link]: ${appUrl}${devResetUrl}`);
      }
    }

    return NextResponse.json({
      message:
        "Nếu email tồn tại và đang hoạt động, hệ thống đã khởi tạo liên kết đặt lại mật khẩu có hiệu lực trong 30 phút.",
      ...(devResetUrl ? { devResetUrl } : {}),
    });
  } catch (err) {
    console.error("POST /api/auth/forgot-password error:", err);
    return NextResponse.json({ error: "Lỗi xử lý yêu cầu quên mật khẩu." }, { status: 500 });
  }
}

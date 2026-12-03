import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, nowIso, queryOne } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createAuthSession, setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, clearRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { logAuditEvent } from "@/lib/audit";
import type { UserRole, UserStatus } from "@/lib/types";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập tài khoản hoặc email.")
    .max(120)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const ipLimit = checkRateLimit(`login:ip:${ip}`, 30, 10 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: `Quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau ${ipLimit.retryAfterSeconds} giây.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Thông tin đăng nhập không hợp lệ." },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const emailLimit = checkRateLimit(`login:email:${email}`, 12, 10 * 60 * 1000);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: `Tài khoản đang được bảo vệ khỏi đăng nhập bất thường. Vui lòng thử lại sau ${emailLimit.retryAfterSeconds} giây.` },
        { status: 429 }
      );
    }

    const user = await queryOne<{
      id: string;
      student_code: string | null;
      full_name: string;
      email: string;
      password_hash: string;
      role: UserRole;
      class_name: string | null;
      grade: string | null;
      status: UserStatus;
      failed_login_attempts: number;
      locked_until: string | null;
    }>(
      `SELECT id, student_code, full_name, email, password_hash, role, class_name, grade,
              status, failed_login_attempts, locked_until
       FROM profiles
       WHERE LOWER(email) = $1`,
      [email]
    );

    if (!user) {
      return NextResponse.json(
        { error: "Tài khoản hoặc mật khẩu không chính xác." },
        { status: 401 }
      );
    }

    if (user.status === "LOCKED" || user.status === "DISABLED") {
      return NextResponse.json(
        { error: "Tài khoản của bạn đã bị khóa hoặc vô hiệu hóa. Vui lòng liên hệ quản trị viên." },
        { status: 403 }
      );
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      const minsLeft = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
      return NextResponse.json(
        { error: `Tài khoản tạm khóa do nhập sai mật khẩu nhiều lần. Thử lại sau ${minsLeft} phút.` },
        { status: 429 }
      );
    }

    const passwordOk = await verifyPassword(password, user.password_hash);
    if (!passwordOk) {
      const nextFails = (user.failed_login_attempts || 0) + 1;
      const lockedUntil =
        nextFails >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
          : null;
      await execute(
        `UPDATE profiles SET failed_login_attempts = $1, locked_until = $2, updated_at = $3 WHERE id = $4`,
        [nextFails, lockedUntil, nowIso(), user.id]
      );
      return NextResponse.json(
        {
          error: lockedUntil
            ? `Bạn đã nhập sai mật khẩu ${MAX_FAILED_ATTEMPTS} lần. Tài khoản tạm khóa ${LOCK_MINUTES} phút.`
            : "Tài khoản hoặc mật khẩu không chính xác.",
        },
        { status: 401 }
      );
    }

    // Reset lockout counters & rate limit on success
    clearRateLimit(`login:email:${email}`);
    await execute(
      `UPDATE profiles SET failed_login_attempts = 0, locked_until = NULL, updated_at = $1 WHERE id = $2`,
      [nowIso(), user.id]
    );

    const { rawToken, expiresAt } = await createAuthSession(user.id, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });
    await setSessionCookie(rawToken, expiresAt);

    await logAuditEvent({
      actorId: user.id,
      action: "AUTH_LOGIN",
      entityType: "profile",
      entityId: user.id,
      metadata: { role: user.role },
      ipAddress: ip,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        studentCode: user.student_code,
        fullName: user.full_name,
        email: user.email,
        role: user.role,
        className: user.class_name,
        grade: user.grade,
        status: user.status,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json({ error: "Lỗi hệ thống khi đăng nhập." }, { status: 500 });
  }
}

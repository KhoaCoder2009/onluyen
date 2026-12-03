import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, newId, nowIso, queryOne } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { createAuthSession, setSessionCookie } from "@/lib/auth/session";
import { getSiteSettings } from "@/lib/settings";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Họ tên phải có ít nhất 2 ký tự.").max(100),
  email: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập tài khoản hoặc email.")
    .max(120)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự.").max(100),
  className: z.string().trim().max(30).optional().default(""),
  grade: z.string().trim().max(10).optional().default("12"),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`register:ip:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Quá nhiều yêu cầu đăng ký. Vui lòng thử lại sau." },
        { status: 429 }
      );
    }

    const settings = await getSiteSettings();
    if (!settings.allowRegistration) {
      return NextResponse.json(
        { error: "Hệ thống hiện đang tạm khóa chức năng tự đăng ký. Vui lòng liên hệ quản trị viên." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Thông tin đăng ký không hợp lệ." },
        { status: 400 }
      );
    }

    const { fullName, email, password, className, grade } = parsed.data;
    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM profiles WHERE LOWER(email) = $1`,
      [email]
    );
    if (existing) {
      return NextResponse.json(
        { error: "Email này đã được sử dụng trong hệ thống." },
        { status: 409 }
      );
    }

    const id = newId();
    const studentCode = `HS${new Date().getFullYear()}${Math.floor(1000 + Math.random() * 9000)}`;
    const passwordHash = await hashPassword(password);
    const now = nowIso();

    await execute(
      `INSERT INTO profiles
       (id, student_code, full_name, email, password_hash, role, class_name, grade, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'STUDENT', $6, $7, 'ACTIVE', $8, $9)`,
      [id, studentCode, fullName, email, passwordHash, className || null, grade || "12", now, now]
    );

    const { rawToken, expiresAt } = await createAuthSession(id, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });
    await setSessionCookie(rawToken, expiresAt);

    return NextResponse.json(
      {
        user: {
          id,
          studentCode,
          fullName,
          email,
          role: "STUDENT",
          className: className || null,
          grade: grade || "12",
          status: "ACTIVE",
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json({ error: "Lỗi hệ thống khi đăng ký." }, { status: 500 });
  }
}

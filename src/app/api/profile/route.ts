import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/guards";
import { execute, nowIso, queryOne } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

const profilePatchSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  className: z.string().trim().max(30).nullable().optional(),
  grade: z.string().trim().max(10).nullable().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, "Mật khẩu mới phải có ít nhất 6 ký tự.").max(100).optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();

    // Explicitly reject privilege escalation fields
    if ("role" in body || "status" in body || "email" in body || "studentCode" in body) {
      return NextResponse.json(
        { error: "Không được phép thay đổi vai trò, trạng thái hoặc email từ trang cá nhân." },
        { status: 403 }
      );
    }

    const parsed = profilePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu cập nhật không hợp lệ." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const now = nowIso();

    if (data.newPassword) {
      if (!data.currentPassword) {
        return NextResponse.json(
          { error: "Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu." },
          { status: 400 }
        );
      }
      const row = await queryOne<{ password_hash: string }>(
        `SELECT password_hash FROM profiles WHERE id = $1`,
        [auth.user.id]
      );
      const valid = row ? await verifyPassword(data.currentPassword, row.password_hash) : false;
      if (!valid) {
        return NextResponse.json(
          { error: "Mật khẩu hiện tại không chính xác." },
          { status: 400 }
        );
      }
      const newHash = await hashPassword(data.newPassword);
      await execute(
        `UPDATE profiles SET password_hash = $1, updated_at = $2 WHERE id = $3`,
        [newHash, now, auth.user.id]
      );
    }

    if (data.fullName !== undefined || data.className !== undefined || data.grade !== undefined) {
      await execute(
        `UPDATE profiles
         SET full_name = COALESCE($1, full_name),
             class_name = COALESCE($2, class_name),
             grade = COALESCE($3, grade),
             updated_at = $4
         WHERE id = $5`,
        [
          data.fullName ?? null,
          data.className === undefined ? null : data.className,
          data.grade === undefined ? null : data.grade,
          now,
          auth.user.id,
        ]
      );
    }

    const updated = await queryOne<{
      id: string;
      student_code: string | null;
      full_name: string;
      email: string;
      role: string;
      class_name: string | null;
      grade: string | null;
      status: string;
    }>(
      `SELECT id, student_code, full_name, email, role, class_name, grade, status FROM profiles WHERE id = $1`,
      [auth.user.id]
    );

    return NextResponse.json({
      user: updated
        ? {
            id: updated.id,
            studentCode: updated.student_code,
            fullName: updated.full_name,
            email: updated.email,
            role: updated.role,
            className: updated.class_name,
            grade: updated.grade,
            status: updated.status,
          }
        : null,
      message: "Cập nhật hồ sơ cá nhân thành công.",
    });
  } catch (err) {
    console.error("PATCH /api/profile error:", err);
    return NextResponse.json({ error: "Không thể cập nhật hồ sơ." }, { status: 500 });
  }
}

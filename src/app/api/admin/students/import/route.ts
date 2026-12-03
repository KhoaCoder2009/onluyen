import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireAdmin } from "@/lib/auth/guards";
import { newId, nowIso, withTransaction } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Vui lòng chọn tệp Excel hoặc CSV." }, { status: 400 });
    }

    const wb = XLSX.read(Buffer.from(await file.arrayBuffer()), { type: "buffer" });
    const first = wb.SheetNames[0];
    if (!first) {
      return NextResponse.json({ error: "Tệp không có trang tính dữ liệu." }, { status: 400 });
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[first], { defval: "" });
    if (rows.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy dòng học sinh nào." }, { status: 400 });
    }

    const errors: string[] = [];
    const prepared: {
      studentCode: string;
      fullName: string;
      email: string;
      className: string | null;
      grade: string;
      passwordHash: string;
    }[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const fullName = String(r.full_name || r.ho_ten || "").trim();
      const email = String(r.email || "").trim().toLowerCase();
      const studentCode =
        String(r.student_code || r.ma_hs || "").trim() ||
        `HS${new Date().getFullYear()}${Math.floor(1000 + Math.random() * 9000)}`;
      const className = String(r.class_name || r.lop || "").trim() || null;
      const grade = String(r.grade || r.khoi || "12").trim();
      const rawPwd = String(r.password || "Student@123456").trim();

      if (!fullName || !email || !email.includes("@")) {
        errors.push(`Dòng ${i + 2}: thiếu họ tên hoặc email hợp lệ.`);
        continue;
      }
      prepared.push({
        studentCode,
        fullName,
        email,
        className,
        grade,
        passwordHash: await hashPassword(rawPwd),
      });
    }

    if (errors.length > 0) {
      return NextResponse.json(
        { error: errors.slice(0, 5).join(" ") },
        { status: 400 }
      );
    }

    const now = nowIso();
    let importedCount = 0;
    await withTransaction(async (tx) => {
      for (const s of prepared) {
        const dup = await tx.queryOne<{ id: string }>(
          `SELECT id FROM profiles WHERE LOWER(email) = $1`,
          [s.email]
        );
        if (dup) continue;
        await tx.execute(
          `INSERT INTO profiles
           (id, student_code, full_name, email, password_hash, role, class_name, grade, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, 'STUDENT', $6, $7, 'ACTIVE', $8, $9)`,
          [newId(), s.studentCode, s.fullName, s.email, s.passwordHash, s.className, s.grade, now, now]
        );
        importedCount++;
      }
    });

    return NextResponse.json({
      importedCount,
      message: `Đã nhập ${importedCount} tài khoản học sinh mới.`,
    });
  } catch (err) {
    console.error("POST /api/admin/students/import error:", err);
    return NextResponse.json({ error: "Không thể nhập danh sách học sinh." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, newId, nowIso, query, queryOne } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { logAuditEvent } from "@/lib/audit";

const createStudentSchema = z.object({
  studentCode: z.string().trim().optional(),
  fullName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự.").max(100),
  email: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập tài khoản hoặc email.")
    .max(120)
    .transform((v) => v.toLowerCase()),
  className: z.string().trim().optional().default(""),
  grade: z.string().trim().optional().default("12"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự."),
});

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const className = searchParams.get("className");
  const status = searchParams.get("status");

  const conditions = ["p.role = 'STUDENT'"];
  const params: unknown[] = [];
  let idx = 1;

  if (q) {
    conditions.push(`(LOWER(p.full_name) LIKE $${idx} OR LOWER(p.email) LIKE $${idx} OR LOWER(COALESCE(p.student_code, '')) LIKE $${idx})`);
    params.push(`%${q.toLowerCase()}%`);
    idx++;
  }
  if (className) {
    conditions.push(`p.class_name = $${idx++}`);
    params.push(className);
  }
  if (status) {
    conditions.push(`p.status = $${idx++}`);
    params.push(status);
  }

  const rows = await query<{
    id: string;
    student_code: string | null;
    full_name: string;
    email: string;
    class_name: string | null;
    grade: string | null;
    status: string;
    created_at: string;
    attempt_count: number;
  }>(
    `SELECT p.id, p.student_code, p.full_name, p.email, p.class_name, p.grade, p.status, p.created_at,
            (SELECT COUNT(*) FROM exam_sessions es WHERE es.student_id = p.id) AS attempt_count
     FROM profiles p
     WHERE ${conditions.join(" AND ")}
     ORDER BY p.created_at DESC`,
    params
  );

  return NextResponse.json({
    students: rows.map((r) => ({
      id: r.id,
      studentCode: r.student_code,
      fullName: r.full_name,
      email: r.email,
      className: r.class_name,
      grade: r.grade,
      status: r.status,
      createdAt: r.created_at,
      attemptCount: Number(r.attempt_count ?? 0),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Thông tin học sinh không hợp lệ." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const dup = await queryOne<{ id: string }>(
    `SELECT id FROM profiles WHERE LOWER(email) = $1`,
    [d.email]
  );
  if (dup) {
    return NextResponse.json({ error: "Email học sinh đã tồn tại." }, { status: 409 });
  }

  const id = newId();
  const studentCode =
    d.studentCode?.trim() || `HS${new Date().getFullYear()}${Math.floor(1000 + Math.random() * 9000)}`;
  const passwordHash = await hashPassword(d.password);
  const now = nowIso();

  await execute(
    `INSERT INTO profiles
     (id, student_code, full_name, email, password_hash, role, class_name, grade, status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, 'STUDENT', $6, $7, 'ACTIVE', $8, $9)`,
    [id, studentCode, d.fullName, d.email, passwordHash, d.className || null, d.grade || "12", now, now]
  );

  await logAuditEvent({
    actorId: auth.user.id,
    action: "STUDENT_CREATED",
    entityType: "profile",
    entityId: id,
    metadata: { email: d.email, studentCode },
  });

  return NextResponse.json({ id, studentCode }, { status: 201 });
}

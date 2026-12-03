import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, newId, nowIso } from "@/lib/db";

export async function POST(
  request: Request,
  context: { params: Promise<{ examId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { examId } = await context.params;
  const body = await request.json();
  const studentId = body.studentId ? String(body.studentId) : null;
  const className = body.className ? String(body.className).trim() : null;

  if (!studentId && !className) {
    return NextResponse.json({ error: "Cần chọn học sinh hoặc tên lớp." }, { status: 400 });
  }

  const id = newId();
  await execute(
    `INSERT INTO exam_enrollments (id, exam_id, student_id, class_name, granted_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, examId, studentId, className, auth.user.id, nowIso()]
  );

  return NextResponse.json({ id }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ examId: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { examId } = await context.params;
  const { searchParams } = new URL(request.url);
  const enrollmentId = searchParams.get("enrollmentId");
  if (!enrollmentId) {
    return NextResponse.json({ error: "Thiếu enrollmentId." }, { status: 400 });
  }

  await execute(`DELETE FROM exam_enrollments WHERE id = $1 AND exam_id = $2`, [
    enrollmentId,
    examId,
  ]);
  return NextResponse.json({ success: true });
}

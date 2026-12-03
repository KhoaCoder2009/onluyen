import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, nowIso, query, queryOne, withTransaction } from "@/lib/db";
import { revokeAllUserSessions } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const student = await queryOne<{
    id: string;
    student_code: string | null;
    full_name: string;
    email: string;
    class_name: string | null;
    grade: string | null;
    status: string;
    created_at: string;
  }>(
    `SELECT id, student_code, full_name, email, class_name, grade, status, created_at
     FROM profiles WHERE id = $1 AND role = 'STUDENT'`,
    [id]
  );
  if (!student) {
    return NextResponse.json({ error: "Không tìm thấy học sinh." }, { status: 404 });
  }

  const history = await query<{
    session_id: string;
    exam_title: string;
    subject_name: string;
    started_at: string;
    submitted_at: string | null;
    status: string;
    total_score: number | null;
    max_score: number | null;
    grading_status: string | null;
  }>(
    `SELECT es.id AS session_id, e.title AS exam_title, s.name AS subject_name,
            es.started_at, es.submitted_at, es.status,
            r.total_score, r.max_score, r.grading_status
     FROM exam_sessions es
     INNER JOIN exams e ON e.id = es.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     LEFT JOIN results r ON r.session_id = es.id
     WHERE es.student_id = $1
     ORDER BY es.started_at DESC`,
    [id]
  );

  return NextResponse.json({ student, history });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();

  await execute(
    `UPDATE profiles
     SET full_name = COALESCE($1, full_name),
         student_code = COALESCE($2, student_code),
         class_name = $3,
         grade = COALESCE($4, grade),
         status = COALESCE($5, status),
         updated_at = $6
     WHERE id = $7 AND role = 'STUDENT'`,
    [
      body.fullName ?? null,
      body.studentCode ?? null,
      body.className === undefined ? null : body.className,
      body.grade ?? null,
      body.status ?? null,
      nowIso(),
      id,
    ]
  );

  if (body.status === "LOCKED" || body.status === "DISABLED") {
    await revokeAllUserSessions(id);
  }

  if (body.status) {
    await createNotification({
      userId: id,
      type: "ACCOUNT_UPDATED",
      title: "Cập nhật trạng thái tài khoản",
      content: `Trạng thái tài khoản của bạn đã được cập nhật thành: ${body.status}.`,
    });
  }

  await logAuditEvent({
    actorId: auth.user.id,
    action: "STUDENT_UPDATED",
    entityType: "profile",
    entityId: id,
    metadata: body,
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const student = await queryOne<{ id: string; full_name: string; email: string }>(
    `SELECT id, full_name, email FROM profiles WHERE id = $1 AND role = 'STUDENT'`,
    [id]
  );
  if (!student) {
    return NextResponse.json({ error: "Không tìm thấy tài khoản học sinh." }, { status: 404 });
  }

  await withTransaction(async (tx) => {
    await tx.execute(`DELETE FROM results WHERE student_id = $1`, [id]);
    await tx.execute(`DELETE FROM exam_sessions WHERE student_id = $1`, [id]);
    await tx.execute(`DELETE FROM exam_enrollments WHERE student_id = $1`, [id]);
    await tx.execute(`DELETE FROM notifications WHERE user_id = $1`, [id]);
    await tx.execute(`DELETE FROM password_reset_tokens WHERE user_id = $1`, [id]);
    await tx.execute(`DELETE FROM auth_sessions WHERE user_id = $1`, [id]);
    await tx.execute(`DELETE FROM profiles WHERE id = $1 AND role = 'STUDENT'`, [id]);
  });

  await logAuditEvent({
    actorId: auth.user.id,
    action: "STUDENT_DELETED",
    entityType: "profile",
    entityId: id,
    metadata: { fullName: student.full_name, email: student.email },
  });

  return NextResponse.json({ success: true });
}

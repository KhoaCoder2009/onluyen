import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, nowIso, parseJson, query, queryOne } from "@/lib/db";
import { validateExamForPublish } from "@/lib/exams/validator";
import { notifyStudentsForExam } from "@/lib/notifications";
import { logAuditEvent } from "@/lib/audit";
import type { SnapshotQuestion } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const exam = await queryOne<{
    id: string;
    title: string;
    duration_minutes: number;
    total_points: number;
    exam_start_at: string | null;
    exam_end_at: string | null;
    access_mode: string;
  }>(`SELECT * FROM exams WHERE id = $1`, [id]);

  if (!exam) {
    return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
  }

  const eqRows = await query<{ question_snapshot: string; points: number; order_index: number }>(
    `SELECT question_snapshot, points, order_index FROM exam_questions WHERE exam_id = $1 ORDER BY order_index ASC`,
    [id]
  );

  const questions: SnapshotQuestion[] = eqRows.map((r) => ({
    ...parseJson<SnapshotQuestion>(r.question_snapshot, {} as SnapshotQuestion),
    points: Number(r.points),
    orderIndex: Number(r.order_index),
  }));

  const validation = validateExamForPublish({
    title: exam.title,
    durationMinutes: Number(exam.duration_minutes),
    totalPoints: Number(exam.total_points),
    examStartAt: exam.exam_start_at,
    examEndAt: exam.exam_end_at,
    questions,
  });

  if (!validation.valid) {
    return NextResponse.json(
      {
        error: "Không thể xuất bản đề thi vì còn lỗi kiểm tra hợp lệ.",
        errors: validation.errors,
      },
      { status: 400 }
    );
  }

  let targetStatus: "OPEN" | "SCHEDULED" = "OPEN";
  try {
    const body = await request.json().catch(() => ({}));
    if (body?.schedule === true || (exam.exam_start_at && new Date(exam.exam_start_at).getTime() > Date.now())) {
      targetStatus = "SCHEDULED";
    }
  } catch {
    // ignore empty body
  }

  await execute(`UPDATE exams SET status = $1, updated_at = $2 WHERE id = $3`, [
    targetStatus,
    nowIso(),
    id,
  ]);

  await notifyStudentsForExam({
    examId: id,
    accessMode: exam.access_mode,
    type: targetStatus === "OPEN" ? "EXAM_OPEN" : "EXAM_SCHEDULED",
    title:
      targetStatus === "OPEN"
        ? `Kỳ thi đang mở: ${exam.title}`
        : `Kỳ thi sắp diễn ra: ${exam.title}`,
    content:
      targetStatus === "OPEN"
        ? "Đề thi đã được xuất bản. Bạn có thể vào xem chi tiết và bắt đầu làm bài."
        : "Đề thi đã được lên lịch. Hãy theo dõi thời gian mở đề.",
    linkUrl: `/exams/${id}`,
  });

  await logAuditEvent({
    actorId: auth.user.id,
    action: "EXAM_PUBLISHED",
    entityType: "exam",
    entityId: id,
    metadata: { status: targetStatus },
  });

  return NextResponse.json({ status: targetStatus });
}

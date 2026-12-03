import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { newId, nowIso, parseJson, queryOne, toBool, toJsonParam, withTransaction } from "@/lib/db";
import { slugifyVietnamese } from "@/lib/utils";
import { logAuditEvent } from "@/lib/audit";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const orig = await queryOne<Record<string, unknown>>(`SELECT * FROM exams WHERE id = $1`, [id]);
  if (!orig) {
    return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
  }

  const newExamId = newId();
  const newTitle = `${String(orig.title)} (Bản sao)`;
  const newSlug = `${slugifyVietnamese(newTitle)}-${newExamId.slice(0, 6)}`;
  const now = nowIso();

  await withTransaction(async (tx) => {
    await tx.execute(
      `INSERT INTO exams
       (id, title, slug, subject_id, grade, exam_type, description, rules, duration_minutes,
        total_points, rounding_precision, attempt_limit, shuffle_questions, shuffle_options,
        show_question_points, result_policy, answer_review_policy, late_join_policy, access_mode,
        exam_start_at, exam_end_at, status, generation_mode, generation_config, created_by, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, 'DRAFT', $22, $23, $24, $25, $26)`,
      [
        newExamId,
        newTitle,
        newSlug,
        orig.subject_id,
        orig.grade,
        orig.exam_type,
        orig.description,
        orig.rules,
        orig.duration_minutes,
        orig.total_points,
        orig.rounding_precision,
        orig.attempt_limit,
        toBool(orig.shuffle_questions),
        toBool(orig.shuffle_options),
        toBool(orig.show_question_points),
        orig.result_policy,
        orig.answer_review_policy,
        orig.late_join_policy,
        orig.access_mode,
        orig.exam_start_at,
        orig.exam_end_at,
        orig.generation_mode,
        toJsonParam(parseJson(orig.generation_config, null)),
        auth.user.id,
        now,
        now,
      ]
    );

    const eqs = await tx.query<{
      question_id: string | null;
      order_index: number;
      points: number;
      question_snapshot: unknown;
    }>(`SELECT question_id, order_index, points, question_snapshot FROM exam_questions WHERE exam_id = $1`, [id]);

    for (const eq of eqs) {
      await tx.execute(
        `INSERT INTO exam_questions (id, exam_id, question_id, order_index, points, question_snapshot, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [newId(), newExamId, eq.question_id, eq.order_index, eq.points, toJsonParam(parseJson(eq.question_snapshot, {})), now]
      );
    }
  });

  await logAuditEvent({
    actorId: auth.user.id,
    action: "EXAM_DUPLICATED",
    entityType: "exam",
    entityId: newExamId,
    metadata: { sourceExamId: id },
  });

  return NextResponse.json({ id: newExamId, title: newTitle }, { status: 201 });
}

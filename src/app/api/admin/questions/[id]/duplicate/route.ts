import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, newId, nowIso, parseJson, queryOne, toJsonParam } from "@/lib/db";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const orig = await queryOne<Record<string, unknown>>(`SELECT * FROM questions WHERE id = $1`, [id]);
  if (!orig) {
    return NextResponse.json({ error: "Không tìm thấy câu hỏi." }, { status: 404 });
  }

  const dupId = newId();
  const now = nowIso();
  await execute(
    `INSERT INTO questions
     (id, subject_id, question_bank_id, grade, chapter, topic, question_type, difficulty,
      content, media, code_snippet, options, correct_answer, grading_config, explanation,
      default_points, group_key, status, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'ACTIVE', $18, $19, $20)`,
    [
      dupId,
      orig.subject_id,
      orig.question_bank_id,
      orig.grade,
      orig.chapter,
      orig.topic,
      orig.question_type,
      orig.difficulty,
      `${String(orig.content)} (Bản sao)`,
      toJsonParam(parseJson(orig.media, [])),
      toJsonParam(parseJson(orig.code_snippet, null)),
      toJsonParam(parseJson(orig.options, null)),
      toJsonParam(parseJson(orig.correct_answer, null)),
      toJsonParam(parseJson(orig.grading_config, null)),
      orig.explanation,
      orig.default_points,
      orig.group_key,
      auth.user.id,
      now,
      now,
    ]
  );

  return NextResponse.json({ id: dupId }, { status: 201 });
}

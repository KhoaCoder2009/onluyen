import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, nowIso, parseJson, queryOne, toJsonParam } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const row = await queryOne<Record<string, unknown>>(
    `SELECT * FROM questions WHERE id = $1`,
    [id]
  );
  if (!row) {
    return NextResponse.json({ error: "Không tìm thấy câu hỏi." }, { status: 404 });
  }

  return NextResponse.json({
    question: {
      id: row.id,
      subjectId: row.subject_id,
      questionBankId: row.question_bank_id,
      grade: row.grade,
      chapter: row.chapter,
      topic: row.topic,
      questionType: row.question_type,
      difficulty: row.difficulty,
      content: row.content,
      media: parseJson(row.media, []),
      codeSnippet: parseJson(row.code_snippet, null),
      options: parseJson(row.options, null),
      correctAnswer: parseJson(row.correct_answer, null),
      gradingConfig: parseJson(row.grading_config, null),
      explanation: row.explanation,
      defaultPoints: Number(row.default_points),
      groupKey: row.group_key,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await queryOne<{ id: string }>(`SELECT id FROM questions WHERE id = $1`, [id]);
  if (!existing) {
    return NextResponse.json({ error: "Không tìm thấy câu hỏi." }, { status: 404 });
  }

  const d = await request.json();
  await execute(
    `UPDATE questions
     SET subject_id = COALESCE($1, subject_id),
         question_bank_id = $2,
         grade = COALESCE($3, grade),
         chapter = COALESCE($4, chapter),
         topic = COALESCE($5, topic),
         question_type = COALESCE($6, question_type),
         difficulty = COALESCE($7, difficulty),
         content = COALESCE($8, content),
         media = COALESCE($9, media),
         code_snippet = $10,
         options = $11,
         correct_answer = $12,
         grading_config = $13,
         explanation = $14,
         default_points = COALESCE($15, default_points),
         group_key = $16,
         status = COALESCE($17, status),
         updated_at = $18
     WHERE id = $19`,
    [
      d.subjectId ?? null,
      d.questionBankId ?? null,
      d.grade ?? null,
      d.chapter ?? null,
      d.topic ?? null,
      d.questionType ?? null,
      d.difficulty ?? null,
      d.content ?? null,
      d.media !== undefined ? toJsonParam(d.media) : null,
      d.codeSnippet !== undefined ? toJsonParam(d.codeSnippet) : null,
      d.options !== undefined ? toJsonParam(d.options) : null,
      d.correctAnswer !== undefined ? toJsonParam(d.correctAnswer) : null,
      d.gradingConfig !== undefined ? toJsonParam(d.gradingConfig) : null,
      d.explanation ?? null,
      d.defaultPoints ?? null,
      d.groupKey ?? null,
      d.status ?? null,
      nowIso(),
      id,
    ]
  );

  await logAuditEvent({
    actorId: auth.user.id,
    action: "QUESTION_UPDATED",
    entityType: "question",
    entityId: id,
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
  // Soft-archive if referenced by any published exam; otherwise hard delete
  const ref = await queryOne<{ id: string }>(
    `SELECT id FROM exam_questions WHERE question_id = $1 LIMIT 1`,
    [id]
  );
  if (ref) {
    await execute(`UPDATE questions SET status = 'ARCHIVED', updated_at = $1 WHERE id = $2`, [
      nowIso(),
      id,
    ]);
  } else {
    await execute(`DELETE FROM questions WHERE id = $1`, [id]);
  }

  await logAuditEvent({
    actorId: auth.user.id,
    action: "QUESTION_DELETED",
    entityType: "question",
    entityId: id,
    metadata: { archived: Boolean(ref) },
  });

  return NextResponse.json({ success: true });
}

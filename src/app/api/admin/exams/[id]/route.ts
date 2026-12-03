import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import {
  execute,
  newId,
  nowIso,
  parseJson,
  query,
  queryOne,
  toBool,
  toJsonParam,
  withTransaction,
} from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";
import type {
  CodeSnippet,
  CorrectAnswer,
  DifficultyLevel,
  GradingConfig,
  MediaAttachment,
  QuestionOptions,
  QuestionType,
  SnapshotQuestion,
} from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const exam = await queryOne<Record<string, unknown>>(
    `SELECT e.*, s.name AS subject_name
     FROM exams e
     INNER JOIN subjects s ON s.id = e.subject_id
     WHERE e.id = $1`,
    [id]
  );
  if (!exam) {
    return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
  }

  const eqRows = await query<{
    id: string;
    question_id: string | null;
    order_index: number;
    points: number;
    question_snapshot: string;
  }>(
    `SELECT id, question_id, order_index, points, question_snapshot
     FROM exam_questions
     WHERE exam_id = $1
     ORDER BY order_index ASC`,
    [id]
  );

  return NextResponse.json({
    exam: {
      id: exam.id,
      title: exam.title,
      slug: exam.slug,
      subjectId: exam.subject_id,
      subjectName: exam.subject_name,
      grade: exam.grade,
      examType: exam.exam_type,
      description: exam.description,
      rules: exam.rules,
      durationMinutes: Number(exam.duration_minutes),
      totalPoints: Number(exam.total_points),
      roundingPrecision: Number(exam.rounding_precision),
      attemptLimit: Number(exam.attempt_limit),
      shuffleQuestions: toBool(exam.shuffle_questions),
      shuffleOptions: toBool(exam.shuffle_options),
      showQuestionPoints: toBool(exam.show_question_points),
      resultPolicy: exam.result_policy,
      answerReviewPolicy: exam.answer_review_policy,
      lateJoinPolicy: exam.late_join_policy,
      accessMode: exam.access_mode,
      examStartAt: exam.exam_start_at,
      examEndAt: exam.exam_end_at,
      status: exam.status,
      generationMode: exam.generation_mode,
      generationConfig: parseJson(exam.generation_config, null),
    },
    questions: eqRows.map((r) => ({
      examQuestionId: r.id,
      questionId: r.question_id,
      orderIndex: Number(r.order_index),
      points: Number(r.points),
      snapshot: parseJson<SnapshotQuestion>(r.question_snapshot, {} as SnapshotQuestion),
    })),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await queryOne<{ id: string }>(`SELECT id FROM exams WHERE id = $1`, [id]);
  if (!existing) {
    return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
  }

  try {
    const d = await request.json();
    const now = nowIso();

    await withTransaction(async (tx) => {
      let computedTotal: number | null = d.totalPoints ?? null;

      if (Array.isArray(d.questions)) {
        await tx.execute(`DELETE FROM exam_questions WHERE exam_id = $1`, [id]);
        let sumPts = 0;

        for (let i = 0; i < d.questions.length; i++) {
          const item = d.questions[i] as {
            questionId: string;
            points?: number;
            snapshot?: SnapshotQuestion;
          };

          const qRow = item.questionId
            ? await tx.queryOne<{
                id: string;
                question_type: QuestionType;
                difficulty: DifficultyLevel;
                chapter: string;
                topic: string;
                content: string;
                media: string | null;
                code_snippet: string | null;
                options: string | null;
                correct_answer: string | null;
                grading_config: string | null;
                explanation: string | null;
                default_points: number;
                group_key: string | null;
              }>(`SELECT * FROM questions WHERE id = $1`, [item.questionId])
            : null;

          let snap: SnapshotQuestion | null = null;
          let pts = 1;

          if (qRow) {
            pts = item.points ?? Number(qRow.default_points) ?? 1;
            snap = {
              questionId: qRow.id,
              orderIndex: i + 1,
              points: pts,
              questionType: qRow.question_type,
              difficulty: qRow.difficulty,
              chapter: qRow.chapter,
              topic: qRow.topic,
              content: qRow.content,
              media: parseJson<MediaAttachment[]>(qRow.media, []),
              codeSnippet: parseJson<CodeSnippet | null>(qRow.code_snippet, null),
              options: parseJson<QuestionOptions>(qRow.options, null),
              correctAnswer: parseJson<CorrectAnswer>(qRow.correct_answer, null),
              gradingConfig: parseJson<GradingConfig | null>(qRow.grading_config, null),
              explanation: qRow.explanation,
              groupKey: qRow.group_key,
            };
          } else if (item.snapshot) {
            pts = item.points ?? item.snapshot.points ?? 1;
            snap = { ...item.snapshot, orderIndex: i + 1, points: pts };
          }

          if (snap) {
            sumPts += pts;
            await tx.execute(
              `INSERT INTO exam_questions (id, exam_id, question_id, order_index, points, question_snapshot, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7)`,
              [newId(), id, qRow?.id ?? null, i + 1, pts, toJsonParam(snap), now]
            );
          }
        }
        if (sumPts > 0) computedTotal = Number(sumPts.toFixed(2));
      }

      await tx.execute(
        `UPDATE exams
         SET title = COALESCE($1, title),
             subject_id = COALESCE($2, subject_id),
             grade = COALESCE($3, grade),
             exam_type = COALESCE($4, exam_type),
             description = COALESCE($5, description),
             rules = COALESCE($6, rules),
             duration_minutes = COALESCE($7, duration_minutes),
             total_points = COALESCE($8, total_points),
             rounding_precision = COALESCE($9, rounding_precision),
             attempt_limit = COALESCE($10, attempt_limit),
             shuffle_questions = COALESCE($11, shuffle_questions),
             shuffle_options = COALESCE($12, shuffle_options),
             show_question_points = COALESCE($13, show_question_points),
             result_policy = COALESCE($14, result_policy),
             answer_review_policy = COALESCE($15, answer_review_policy),
             late_join_policy = COALESCE($16, late_join_policy),
             access_mode = COALESCE($17, access_mode),
             exam_start_at = $18,
             exam_end_at = $19,
             generation_mode = COALESCE($20, generation_mode),
             generation_config = COALESCE($21, generation_config),
             updated_at = $22
         WHERE id = $23`,
        [
          d.title ?? null,
          d.subjectId ?? null,
          d.grade ?? null,
          d.examType ?? null,
          d.description ?? null,
          d.rules ?? null,
          d.durationMinutes ?? null,
          computedTotal,
          d.roundingPrecision ?? null,
          d.attemptLimit ?? null,
          d.shuffleQuestions === undefined ? null : d.shuffleQuestions,
          d.shuffleOptions === undefined ? null : d.shuffleOptions,
          d.showQuestionPoints === undefined ? null : d.showQuestionPoints,
          d.resultPolicy ?? null,
          d.answerReviewPolicy ?? null,
          d.lateJoinPolicy ?? null,
          d.accessMode ?? null,
          d.examStartAt === undefined ? null : d.examStartAt || null,
          d.examEndAt === undefined ? null : d.examEndAt || null,
          d.generationMode ?? null,
          d.generationConfig !== undefined ? toJsonParam(d.generationConfig) : null,
          now,
          id,
        ]
      );
    });

    await logAuditEvent({
      actorId: auth.user.id,
      action: "EXAM_UPDATED",
      entityType: "exam",
      entityId: id,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("PATCH /api/admin/exams/[id] error:", err);
    return NextResponse.json({ error: "Không thể cập nhật đề thi." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const hasSession = await queryOne<{ id: string }>(
    `SELECT id FROM exam_sessions WHERE exam_id = $1 LIMIT 1`,
    [id]
  );
  if (hasSession) {
    return NextResponse.json(
      { error: "Đề thi đã có học sinh dự thi. Hãy đóng hoặc ẩn đề thi thay vì xóa để bảo toàn kết quả." },
      { status: 409 }
    );
  }

  await execute(`DELETE FROM exams WHERE id = $1`, [id]);
  await logAuditEvent({
    actorId: auth.user.id,
    action: "EXAM_DELETED",
    entityType: "exam",
    entityId: id,
  });
  return NextResponse.json({ success: true });
}

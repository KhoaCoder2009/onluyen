import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import {
  newId,
  nowIso,
  parseJson,
  query,
  queryOne,
  toBool,
  toJsonParam,
  withTransaction,
} from "@/lib/db";
import { slugifyVietnamese } from "@/lib/utils";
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

const examQuestionItemSchema = z.object({
  questionId: z.string().min(1),
  points: z.number().positive().optional(),
  snapshot: z.any().optional(),
});

const createExamSchema = z.object({
  title: z.string().trim().min(3, "Tên đề thi tối thiểu 3 ký tự.").max(200),
  subjectId: z.string().min(1, "Vui lòng chọn môn thi."),
  grade: z.string().trim().default("12"),
  examType: z.string().trim().default("Kiểm tra định kỳ"),
  description: z.string().trim().default(""),
  rules: z.string().trim().default(""),
  durationMinutes: z.number().int().positive("Thời gian làm bài phải > 0 phút."),
  totalPoints: z.number().positive("Tổng điểm phải > 0.").default(10),
  roundingPrecision: z.number().int().min(0).max(4).default(2),
  attemptLimit: z.number().int().min(1).default(1),
  shuffleQuestions: z.boolean().default(false),
  shuffleOptions: z.boolean().default(false),
  showQuestionPoints: z.boolean().default(true),
  resultPolicy: z
    .enum(["IMMEDIATE", "AFTER_EXAM_END", "AFTER_MANUAL_GRADING", "HIDDEN"])
    .default("IMMEDIATE"),
  answerReviewPolicy: z
    .enum(["NONE", "SELECTED_ONLY", "WITH_CORRECT_ANSWER", "WITH_EXPLANATION"])
    .default("WITH_EXPLANATION"),
  lateJoinPolicy: z
    .enum(["CLAMP_TO_END", "FULL_DURATION_CAPPED"])
    .default("CLAMP_TO_END"),
  accessMode: z.enum(["PUBLIC", "ASSIGNED", "ACCESS_CODE"]).default("PUBLIC"),
  examStartAt: z.string().nullable().optional(),
  examEndAt: z.string().nullable().optional(),
  generationMode: z.enum(["MANUAL", "AUTO"]).default("MANUAL"),
  generationConfig: z.any().nullable().optional(),
  questions: z.array(examQuestionItemSchema).default([]),
});

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const status = searchParams.get("status");
  const q = searchParams.get("q");

  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (subjectId) {
    conditions.push(`e.subject_id = $${idx++}`);
    params.push(subjectId);
  }
  if (status) {
    conditions.push(`e.status = $${idx++}`);
    params.push(status);
  }
  if (q) {
    conditions.push(`LOWER(e.title) LIKE $${idx++}`);
    params.push(`%${q.toLowerCase()}%`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await query<{
    id: string;
    title: string;
    slug: string;
    subject_id: string;
    subject_name: string;
    grade: string;
    exam_type: string;
    duration_minutes: number;
    total_points: number;
    attempt_limit: number;
    access_mode: string;
    status: string;
    generation_mode: string;
    exam_start_at: string | null;
    exam_end_at: string | null;
    question_count: number;
    session_count: number;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT e.*, s.name AS subject_name,
            (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id = e.id) AS question_count,
            (SELECT COUNT(*) FROM exam_sessions es WHERE es.exam_id = e.id) AS session_count
     FROM exams e
     INNER JOIN subjects s ON s.id = e.subject_id
     ${where}
     ORDER BY e.updated_at DESC`,
    params
  );

  return NextResponse.json({
    exams: rows.map((r) => ({
      id: r.id,
      title: r.title,
      slug: r.slug,
      subjectId: r.subject_id,
      subjectName: r.subject_name,
      grade: r.grade,
      examType: r.exam_type,
      durationMinutes: Number(r.duration_minutes),
      totalPoints: Number(r.total_points),
      attemptLimit: Number(r.attempt_limit),
      accessMode: r.access_mode,
      status: r.status,
      generationMode: r.generation_mode,
      examStartAt: r.exam_start_at,
      examEndAt: r.exam_end_at,
      questionCount: Number(r.question_count ?? 0),
      sessionCount: Number(r.session_count ?? 0),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createExamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Thông tin đề thi không hợp lệ." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const examId = newId();
    const baseSlug = slugifyVietnamese(d.title) || "de-thi";
    const slug = `${baseSlug}-${examId.slice(0, 6)}`;
    const now = nowIso();

    await withTransaction(async (tx) => {
      let computedTotal = d.totalPoints;
      const snapshots: { questionId: string | null; points: number; snapshot: SnapshotQuestion }[] = [];

      for (let i = 0; i < d.questions.length; i++) {
        const item = d.questions[i];
        const qRow = await tx.queryOne<{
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
        }>(`SELECT * FROM questions WHERE id = $1`, [item.questionId]);

        if (qRow) {
          const pts = item.points ?? Number(qRow.default_points) ?? 1;
          const snap: SnapshotQuestion = {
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
          snapshots.push({ questionId: qRow.id, points: pts, snapshot: snap });
        } else if (item.snapshot) {
          const snap = item.snapshot as SnapshotQuestion;
          const pts = item.points ?? snap.points ?? 1;
          snapshots.push({
            questionId: null,
            points: pts,
            snapshot: { ...snap, orderIndex: i + 1, points: pts },
          });
        }
      }

      if (snapshots.length > 0) {
        const sumPts = snapshots.reduce((s, x) => s + x.points, 0);
        if (sumPts > 0) computedTotal = Number(sumPts.toFixed(2));
      }

      await tx.execute(
        `INSERT INTO exams
         (id, title, slug, subject_id, grade, exam_type, description, rules, duration_minutes,
          total_points, rounding_precision, attempt_limit, shuffle_questions, shuffle_options,
          show_question_points, result_policy, answer_review_policy, late_join_policy, access_mode,
          exam_start_at, exam_end_at, status, generation_mode, generation_config, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, 'DRAFT', $22, $23, $24, $25, $26)`,
        [
          examId,
          d.title,
          slug,
          d.subjectId,
          d.grade,
          d.examType,
          d.description,
          d.rules,
          d.durationMinutes,
          computedTotal,
          d.roundingPrecision,
          d.attemptLimit,
          d.shuffleQuestions,
          d.shuffleOptions,
          d.showQuestionPoints,
          d.resultPolicy,
          d.answerReviewPolicy,
          d.lateJoinPolicy,
          d.accessMode,
          d.examStartAt || null,
          d.examEndAt || null,
          d.generationMode,
          toJsonParam(d.generationConfig ?? null),
          auth.user.id,
          now,
          now,
        ]
      );

      for (let i = 0; i < snapshots.length; i++) {
        const s = snapshots[i];
        await tx.execute(
          `INSERT INTO exam_questions (id, exam_id, question_id, order_index, points, question_snapshot, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [newId(), examId, s.questionId, i + 1, s.points, toJsonParam(s.snapshot), now]
        );
      }
    });

    await logAuditEvent({
      actorId: auth.user.id,
      action: "EXAM_CREATED",
      entityType: "exam",
      entityId: examId,
      metadata: { title: d.title, mode: d.generationMode, questionCount: d.questions.length },
    });

    return NextResponse.json({ id: examId, slug }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/exams error:", err);
    return NextResponse.json({ error: "Không thể tạo đề thi." }, { status: 500 });
  }
}

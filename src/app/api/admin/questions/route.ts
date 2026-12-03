import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, newId, nowIso, parseJson, query, toJsonParam } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";
import type {
  CodeSnippet,
  CorrectAnswer,
  DifficultyLevel,
  GradingConfig,
  MediaAttachment,
  QuestionOptions,
  QuestionStatus,
  QuestionType,
} from "@/lib/types";

const createQuestionSchema = z.object({
  subjectId: z.string().min(1, "Vui lòng chọn môn học."),
  questionBankId: z.string().nullable().optional(),
  grade: z.string().trim().default("12"),
  chapter: z.string().trim().default(""),
  topic: z.string().trim().default(""),
  questionType: z.enum([
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "TRUE_FALSE",
    "SHORT_ANSWER",
    "FILL_IN_BLANK",
    "MATCHING",
    "ESSAY",
  ]),
  difficulty: z.enum([
    "RECOGNITION",
    "COMPREHENSION",
    "APPLICATION",
    "HIGH_APPLICATION",
  ]),
  content: z.string().trim().min(1, "Nội dung câu hỏi không được để trống."),
  media: z.array(z.any()).optional().default([]),
  codeSnippet: z.any().nullable().optional(),
  options: z.any().nullable().optional(),
  correctAnswer: z.any().nullable().optional(),
  gradingConfig: z.any().nullable().optional(),
  explanation: z.string().nullable().optional(),
  defaultPoints: z.number().positive("Điểm mặc định phải lớn hơn 0.").default(1),
  groupKey: z.string().trim().nullable().optional(),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).default("ACTIVE"),
});

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const grade = searchParams.get("grade");
  const chapter = searchParams.get("chapter");
  const topic = searchParams.get("topic");
  const questionType = searchParams.get("questionType");
  const difficulty = searchParams.get("difficulty");
  const status = searchParams.get("status");
  const q = searchParams.get("q");

  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (subjectId) {
    conditions.push(`qs.subject_id = $${idx++}`);
    params.push(subjectId);
  }
  if (grade) {
    conditions.push(`qs.grade = $${idx++}`);
    params.push(grade);
  }
  if (chapter) {
    conditions.push(`LOWER(qs.chapter) LIKE $${idx++}`);
    params.push(`%${chapter.toLowerCase()}%`);
  }
  if (topic) {
    conditions.push(`LOWER(qs.topic) LIKE $${idx++}`);
    params.push(`%${topic.toLowerCase()}%`);
  }
  if (questionType) {
    conditions.push(`qs.question_type = $${idx++}`);
    params.push(questionType);
  }
  if (difficulty) {
    conditions.push(`qs.difficulty = $${idx++}`);
    params.push(difficulty);
  }
  if (status) {
    conditions.push(`qs.status = $${idx++}`);
    params.push(status);
  } else {
    conditions.push(`qs.status != 'ARCHIVED'`);
  }
  if (q) {
    conditions.push(`(LOWER(qs.content) LIKE $${idx} OR LOWER(qs.chapter) LIKE $${idx} OR LOWER(qs.topic) LIKE $${idx})`);
    params.push(`%${q.toLowerCase()}%`);
    idx++;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await query<{
    id: string;
    subject_id: string;
    subject_name: string;
    subject_slug: string;
    question_bank_id: string | null;
    grade: string;
    chapter: string;
    topic: string;
    question_type: QuestionType;
    difficulty: DifficultyLevel;
    content: string;
    media: string | null;
    code_snippet: string | null;
    options: string | null;
    correct_answer: string | null;
    grading_config: string | null;
    explanation: string | null;
    default_points: number;
    group_key: string | null;
    status: QuestionStatus;
    created_by: string | null;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT qs.*, s.name AS subject_name, s.slug AS subject_slug
     FROM questions qs
     INNER JOIN subjects s ON s.id = qs.subject_id
     ${where}
     ORDER BY qs.updated_at DESC
     LIMIT 300`,
    params
  );

  return NextResponse.json({
    questions: rows.map((r) => ({
      id: r.id,
      subjectId: r.subject_id,
      subjectName: r.subject_name,
      subjectSlug: r.subject_slug,
      questionBankId: r.question_bank_id,
      grade: r.grade,
      chapter: r.chapter,
      topic: r.topic,
      questionType: r.question_type,
      difficulty: r.difficulty,
      content: r.content,
      media: parseJson<MediaAttachment[]>(r.media, []),
      codeSnippet: parseJson<CodeSnippet | null>(r.code_snippet, null),
      options: parseJson<QuestionOptions>(r.options, null),
      correctAnswer: parseJson<CorrectAnswer>(r.correct_answer, null),
      gradingConfig: parseJson<GradingConfig | null>(r.grading_config, null),
      explanation: r.explanation,
      defaultPoints: Number(r.default_points),
      groupKey: r.group_key,
      status: r.status,
      createdBy: r.created_by,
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
    const parsed = createQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu câu hỏi không hợp lệ." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const id = newId();
    const now = nowIso();

    await execute(
      `INSERT INTO questions
       (id, subject_id, question_bank_id, grade, chapter, topic, question_type, difficulty,
        content, media, code_snippet, options, correct_answer, grading_config, explanation,
        default_points, group_key, status, created_by, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
      [
        id,
        d.subjectId,
        d.questionBankId ?? null,
        d.grade,
        d.chapter,
        d.topic,
        d.questionType,
        d.difficulty,
        d.content,
        toJsonParam(d.media ?? []),
        toJsonParam(d.codeSnippet ?? null),
        toJsonParam(d.options ?? null),
        toJsonParam(d.correctAnswer ?? null),
        toJsonParam(d.gradingConfig ?? null),
        d.explanation ?? null,
        d.defaultPoints,
        d.groupKey || null,
        d.status,
        auth.user.id,
        now,
        now,
      ]
    );

    await logAuditEvent({
      actorId: auth.user.id,
      action: "QUESTION_CREATED",
      entityType: "question",
      entityId: id,
      metadata: { questionType: d.questionType, difficulty: d.difficulty },
    });

    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/questions error:", err);
    return NextResponse.json({ error: "Không thể tạo câu hỏi." }, { status: 500 });
  }
}

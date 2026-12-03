import crypto from "node:crypto";
import { parseJson, query } from "@/lib/db";
import type {
  CorrectAnswer,
  DifficultyLevel,
  GradingConfig,
  MediaAttachment,
  QuestionOptions,
  QuestionType,
  SnapshotQuestion,
  CodeSnippet,
} from "@/lib/types";
import { DIFFICULTY_LABELS } from "@/lib/types";

export interface AutoExamCriteria {
  subjectId: string;
  grade?: string;
  chapters?: string[];
  questionTypes?: QuestionType[];
  totalQuestions: number;
  totalPoints?: number;
  distribution: Record<DifficultyLevel, number>; // counts OR percentages when isPercentage=true
  isPercentage?: boolean;
}

export interface DifficultyAvailability {
  difficulty: DifficultyLevel;
  label: string;
  required: number;
  available: number;
  deficit: number;
}

export interface AutoExamCheckResult {
  canGenerate: boolean;
  totalRequired: number;
  totalAvailable: number;
  breakdown: DifficultyAvailability[];
  message: string;
}

interface QuestionRow {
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
}

export function resolveDifficultyTargets(
  totalQuestions: number,
  distribution: Record<DifficultyLevel, number>,
  isPercentage = false
): Record<DifficultyLevel, number> {
  const levels: DifficultyLevel[] = [
    "RECOGNITION",
    "COMPREHENSION",
    "APPLICATION",
    "HIGH_APPLICATION",
  ];

  if (!isPercentage) {
    return {
      RECOGNITION: Math.max(0, Math.round(distribution.RECOGNITION ?? 0)),
      COMPREHENSION: Math.max(0, Math.round(distribution.COMPREHENSION ?? 0)),
      APPLICATION: Math.max(0, Math.round(distribution.APPLICATION ?? 0)),
      HIGH_APPLICATION: Math.max(0, Math.round(distribution.HIGH_APPLICATION ?? 0)),
    };
  }

  // Largest remainder method so percentages always sum cleanly to totalQuestions
  const exact = levels.map((lvl) => {
    const pct = Math.max(0, distribution[lvl] ?? 0);
    const raw = (pct / 100) * totalQuestions;
    const floor = Math.floor(raw);
    return { lvl, floor, rem: raw - floor };
  });

  const sumFloor = exact.reduce((acc, x) => acc + x.floor, 0);
  let remaining = Math.max(0, totalQuestions - sumFloor);
  const byRem = [...exact].sort((a, b) => b.rem - a.rem);
  for (const item of byRem) {
    if (remaining <= 0) break;
    item.floor += 1;
    remaining--;
  }

  return exact.reduce((acc, item) => {
    acc[item.lvl] = item.floor;
    return acc;
  }, {} as Record<DifficultyLevel, number>);
}

async function fetchMatchingCandidateRows(criteria: AutoExamCriteria): Promise<QuestionRow[]> {
  const conditions: string[] = ["subject_id = $1", "status = 'ACTIVE'"];
  const params: unknown[] = [criteria.subjectId];
  let pIdx = 2;

  if (criteria.grade && criteria.grade !== "ALL") {
    conditions.push(`grade = $${pIdx++}`);
    params.push(criteria.grade);
  }

  if (criteria.chapters && criteria.chapters.length > 0) {
    const placeholders = criteria.chapters.map(() => `$${pIdx++}`).join(", ");
    conditions.push(`chapter IN (${placeholders})`);
    params.push(...criteria.chapters);
  }

  if (criteria.questionTypes && criteria.questionTypes.length > 0) {
    const placeholders = criteria.questionTypes.map(() => `$${pIdx++}`).join(", ");
    conditions.push(`question_type IN (${placeholders})`);
    params.push(...criteria.questionTypes);
  }

  return query<QuestionRow>(
    `SELECT id, question_type, difficulty, chapter, topic, content, media, code_snippet,
            options, correct_answer, grading_config, explanation, default_points, group_key
     FROM questions
     WHERE ${conditions.join(" AND ")}`,
    params
  );
}

export async function checkAutoGenerationAvailability(
  criteria: AutoExamCriteria
): Promise<{ check: AutoExamCheckResult; rowsByDifficulty: Map<DifficultyLevel, QuestionRow[]> }> {
  const targets = resolveDifficultyTargets(
    criteria.totalQuestions,
    criteria.distribution,
    criteria.isPercentage
  );

  const rows = await fetchMatchingCandidateRows(criteria);
  const rowsByDifficulty = new Map<DifficultyLevel, QuestionRow[]>([
    ["RECOGNITION", []],
    ["COMPREHENSION", []],
    ["APPLICATION", []],
    ["HIGH_APPLICATION", []],
  ]);

  for (const r of rows) {
    rowsByDifficulty.get(r.difficulty)?.push(r);
  }

  const levels: DifficultyLevel[] = [
    "RECOGNITION",
    "COMPREHENSION",
    "APPLICATION",
    "HIGH_APPLICATION",
  ];

  const breakdown: DifficultyAvailability[] = levels.map((difficulty) => {
    const required = targets[difficulty];
    const available = rowsByDifficulty.get(difficulty)?.length ?? 0;
    const deficit = Math.max(0, required - available);
    return {
      difficulty,
      label: DIFFICULTY_LABELS[difficulty],
      required,
      available,
      deficit,
    };
  });

  const deficits = breakdown.filter((b) => b.deficit > 0);
  const canGenerate = deficits.length === 0 && breakdown.reduce((s, b) => s + b.required, 0) > 0;

  let message = "Ngân hàng câu hỏi đáp ứng đủ cấu trúc đề thi.";
  if (deficits.length > 0) {
    const detail = deficits
      .map((d) => `${d.label}: thiếu ${d.deficit} câu (cần ${d.required}, hiện có ${d.available})`)
      .join("; ");
    message = `Ngân hàng câu hỏi không đủ số lượng theo yêu cầu: ${detail}. Tuyệt đối không tự tạo câu hỏi giả.`;
  }

  return {
    check: {
      canGenerate,
      totalRequired: breakdown.reduce((s, b) => s + b.required, 0),
      totalAvailable: rows.length,
      breakdown,
      message,
    },
    rowsByDifficulty,
  };
}

function pickRandomDistinct<T>(items: T[], count: number): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export async function selectQuestionsForAutoExam(
  criteria: AutoExamCriteria
): Promise<{ questions: SnapshotQuestion[]; check: AutoExamCheckResult }> {
  const { check, rowsByDifficulty } = await checkAutoGenerationAvailability(criteria);
  if (!check.canGenerate) {
    throw new Error(check.message);
  }

  const pickedRows: QuestionRow[] = [];
  for (const item of check.breakdown) {
    if (item.required <= 0) continue;
    const pool = rowsByDifficulty.get(item.difficulty) ?? [];
    pickedRows.push(...pickRandomDistinct(pool, item.required));
  }

  const totalPoints = criteria.totalPoints ?? 10;
  const count = pickedRows.length;
  const basePoint = Math.floor((totalPoints / count) * 100) / 100;
  const remainder = Math.round((totalPoints - basePoint * count) * 100) / 100;

  const questions: SnapshotQuestion[] = pickedRows.map((r, index) => {
    const extra = index === count - 1 ? remainder : 0;
    const points = Math.round((basePoint + extra) * 100) / 100;
    return {
      questionId: r.id,
      orderIndex: index + 1,
      points: points > 0 ? points : 1,
      questionType: r.question_type,
      difficulty: r.difficulty,
      chapter: r.chapter,
      topic: r.topic,
      content: r.content,
      media: parseJson<MediaAttachment[]>(r.media, []),
      codeSnippet: parseJson<CodeSnippet | null>(r.code_snippet, null),
      options: parseJson<QuestionOptions>(r.options, null),
      correctAnswer: parseJson<CorrectAnswer>(r.correct_answer, null),
      gradingConfig: parseJson<GradingConfig | null>(r.grading_config, null),
      explanation: r.explanation,
      groupKey: r.group_key,
    };
  });

  return { questions, check };
}

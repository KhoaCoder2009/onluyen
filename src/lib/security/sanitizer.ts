import type {
  AnswerData,
  AnswerReviewPolicy,
  ChoiceOption,
  CorrectAnswer,
  MatchingOptions,
  QuestionBreakdownItem,
  ResultPolicy,
  SnapshotQuestion,
  StudentExamQuestion,
  TrueFalseStatement,
} from "@/lib/types";

function extractBlankIds(q: SnapshotQuestion): string[] {
  if (q.options && typeof q.options === "object" && "blankIds" in q.options) {
    const ids = (q.options as { blankIds?: string[] }).blankIds;
    if (Array.isArray(ids) && ids.length > 0) return ids;
  }
  if (q.gradingConfig?.blanks && q.gradingConfig.blanks.length > 0) {
    return q.gradingConfig.blanks.map((b) => b.id);
  }
  if (q.correctAnswer && typeof q.correctAnswer === "object" && !Array.isArray(q.correctAnswer)) {
    const keys = Object.keys(q.correctAnswer as Record<string, unknown>);
    if (keys.length > 0) return keys;
  }
  const matches = Array.from(q.content.matchAll(/\{\{(\w+)\}\}/g)).map((m) => m[1]);
  if (matches.length > 0) return Array.from(new Set(matches));
  return ["1"];
}

function sanitizeOptionsForStudent(q: SnapshotQuestion): StudentExamQuestion["options"] {
  if (!q.options) {
    if (q.questionType === "FILL_IN_BLANK") {
      return { blankIds: extractBlankIds(q) };
    }
    return null;
  }

  if (q.questionType === "SINGLE_CHOICE" || q.questionType === "MULTIPLE_CHOICE") {
    const list = Array.isArray(q.options) ? (q.options as ChoiceOption[]) : [];
    return list.map((opt) => ({
      id: String(opt.id),
      label: opt.label,
      text: String(opt.text ?? ""),
    }));
  }

  if (q.questionType === "TRUE_FALSE") {
    const list = Array.isArray(q.options) ? (q.options as TrueFalseStatement[]) : [];
    return list.map((st) => ({
      id: String(st.id),
      label: String(st.label ?? st.id),
      text: String(st.text ?? ""),
    }));
  }

  if (q.questionType === "MATCHING") {
    const m = q.options as MatchingOptions;
    return {
      left: (m.left ?? []).map((item) => ({ id: String(item.id), text: String(item.text ?? "") })),
      right: (m.right ?? []).map((item) => ({ id: String(item.id), text: String(item.text ?? "") })),
    };
  }

  if (q.questionType === "FILL_IN_BLANK") {
    return { blankIds: extractBlankIds(q) };
  }

  return null;
}

/**
 * STRICT ALLOWLIST SANITIZER:
 * Never includes correctAnswer, gradingConfig, explanation, or any hidden answer keys.
 */
export function sanitizeExamQuestionForStudent(
  q: SnapshotQuestion,
  showPoints: boolean
): StudentExamQuestion {
  const sanitizedOptions = sanitizeOptionsForStudent(q);
  const blankIds = q.questionType === "FILL_IN_BLANK" ? extractBlankIds(q) : undefined;

  return {
    questionId: q.questionId,
    orderIndex: q.orderIndex,
    ...(showPoints ? { points: q.points } : {}),
    questionType: q.questionType,
    difficulty: q.difficulty,
    chapter: q.chapter,
    topic: q.topic,
    content: q.content,
    media: Array.isArray(q.media) ? q.media : [],
    codeSnippet: q.codeSnippet ? { language: q.codeSnippet.language, code: q.codeSnippet.code } : null,
    options: sanitizedOptions,
    ...(blankIds ? { blankCount: blankIds.length } : {}),
    groupKey: q.groupKey ?? null,
  };
}

export interface SafeResultReviewItem {
  questionId: string;
  orderIndex: number;
  questionType: SnapshotQuestion["questionType"];
  content: string;
  media: SnapshotQuestion["media"];
  codeSnippet: SnapshotQuestion["codeSnippet"];
  options: StudentExamQuestion["options"];
  maxScore: number;
  earnedScore: number | null;
  outcome: QuestionBreakdownItem["outcome"] | null;
  studentAnswer: AnswerData | null;
  correctAnswer?: CorrectAnswer;
  explanation?: string | null;
  manualFeedback?: string | null;
}

export function canStudentViewResultScore(params: {
  resultPolicy: ResultPolicy;
  gradingStatus: string;
  isPublished: boolean;
  examEndAt: string | null;
  examStatus: string;
}): { allowed: boolean; reason: string | null } {
  if (!params.isPublished) {
    return { allowed: false, reason: "Kết quả bài thi đang chờ quản trị viên công bố." };
  }
  if (params.resultPolicy === "HIDDEN") {
    return { allowed: false, reason: "Kỳ thi này không công khai điểm số trực tuyến." };
  }
  if (params.resultPolicy === "AFTER_MANUAL_GRADING" && params.gradingStatus === "PENDING_MANUAL") {
    return { allowed: false, reason: "Bài thi có câu tự luận đang chờ giáo viên chấm điểm." };
  }
  if (params.resultPolicy === "AFTER_EXAM_END") {
    const endedByTime =
      params.examEndAt ? Date.now() >= new Date(params.examEndAt).getTime() : false;
    const endedByStatus = params.examStatus === "ENDED" || params.examStatus === "CLOSED";
    if (!endedByTime && !endedByStatus) {
      return {
        allowed: false,
        reason: "Điểm số sẽ được công bố sau khi kỳ thi kết thúc.",
      };
    }
  }
  return { allowed: true, reason: null };
}

export function canStudentViewAnswerKey(params: {
  answerReviewPolicy: AnswerReviewPolicy;
  resultAllowed: boolean;
  gradingStatus: string;
  examEndAt: string | null;
  examStatus: string;
}): {
  canReviewQuestions: boolean;
  canSeeCorrectAnswer: boolean;
  canSeeExplanation: boolean;
} {
  if (!params.resultAllowed || params.answerReviewPolicy === "NONE") {
    return { canReviewQuestions: false, canSeeCorrectAnswer: false, canSeeExplanation: false };
  }
  if (params.answerReviewPolicy === "SELECTED_ONLY") {
    return { canReviewQuestions: true, canSeeCorrectAnswer: false, canSeeExplanation: false };
  }
  if (params.answerReviewPolicy === "WITH_CORRECT_ANSWER") {
    return { canReviewQuestions: true, canSeeCorrectAnswer: true, canSeeExplanation: false };
  }
  return { canReviewQuestions: true, canSeeCorrectAnswer: true, canSeeExplanation: true };
}

export function buildSafeResultReview(params: {
  questions: SnapshotQuestion[];
  breakdown: QuestionBreakdownItem[];
  answersByQuestionId: Map<string, AnswerData | null>;
  canReviewQuestions: boolean;
  canSeeCorrectAnswer: boolean;
  canSeeExplanation: boolean;
  showScore: boolean;
}): SafeResultReviewItem[] {
  if (!params.canReviewQuestions) return [];

  const breakdownMap = new Map(params.breakdown.map((b) => [b.questionId, b]));

  return params.questions.map((q) => {
    const bd = breakdownMap.get(q.questionId);
    const studentAnswer = params.answersByQuestionId.get(q.questionId) ?? bd?.studentAnswer ?? null;

    return {
      questionId: q.questionId,
      orderIndex: q.orderIndex,
      questionType: q.questionType,
      content: q.content,
      media: Array.isArray(q.media) ? q.media : [],
      codeSnippet: q.codeSnippet ?? null,
      options: sanitizeOptionsForStudent(q),
      maxScore: q.points,
      earnedScore: params.showScore ? (bd?.earnedScore ?? 0) : null,
      outcome: params.showScore ? (bd?.outcome ?? "UNANSWERED") : null,
      studentAnswer,
      manualFeedback: bd?.manualFeedback ?? null,
      ...(params.canSeeCorrectAnswer ? { correctAnswer: q.correctAnswer } : {}),
      ...(params.canSeeExplanation && q.explanation ? { explanation: q.explanation } : {}),
    };
  });
}

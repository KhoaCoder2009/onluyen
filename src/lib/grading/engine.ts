import type {
  AnswerData,
  CorrectAnswer,
  GradingConfig,
  GradingStatus,
  QuestionBreakdownItem,
  SnapshotQuestion,
} from "@/lib/types";

export interface GradeSessionInput {
  questions: SnapshotQuestion[];
  answersByQuestionId: Map<string, AnswerData | null>;
  manualGradesByQuestionId?: Map<string, { score: number; feedback: string | null }>;
  roundingPrecision?: number;
}

export interface GradeSessionOutput {
  automaticScore: number;
  manualScore: number;
  totalScore: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  partialCount: number;
  unansweredCount: number;
  essayCount: number;
  gradingStatus: GradingStatus;
  breakdown: QuestionBreakdownItem[];
}

export function roundScore(val: number, precision = 2): number {
  const factor = 10 ** precision;
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

function normalizeString(
  raw: string,
  config?: { trimWhitespace?: boolean; collapseSpaces?: boolean; caseSensitive?: boolean } | null
): string {
  let out = raw;
  if (config?.trimWhitespace !== false) {
    out = out.trim();
  }
  if (config?.collapseSpaces !== false) {
    out = out.replace(/\s+/g, " ");
  }
  if (!config?.caseSensitive) {
    out = out.toLowerCase();
  }
  return out;
}

function parseFlexibleNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "").replace(",", ".");
  if (!cleaned) return null;
  // Support simple fraction a/b as well as decimal
  if (/^-?\d+(\.\d+)?\/-?\d+(\.\d+)?$/.test(cleaned)) {
    const [numStr, denStr] = cleaned.split("/");
    const num = Number(numStr);
    const den = Number(denStr);
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
      return num / den;
    }
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function matchesAcceptedValue(
  studentRaw: string,
  acceptedList: string[],
  config?: { isNumeric?: boolean; tolerance?: number | null; caseSensitive?: boolean; trimWhitespace?: boolean; collapseSpaces?: boolean } | null
): boolean {
  const trimmed = studentRaw.trim();
  if (!trimmed) return false;

  const isNumericMode = Boolean(config?.isNumeric) || (config?.tolerance !== undefined && config?.tolerance !== null);

  if (isNumericMode) {
    const studentNum = parseFlexibleNumber(trimmed);
    if (studentNum === null) return false;
    const tol = typeof config?.tolerance === "number" && config.tolerance >= 0 ? config.tolerance : 1e-6;
    for (const acc of acceptedList) {
      const accNum = parseFlexibleNumber(String(acc));
      if (accNum !== null && Math.abs(studentNum - accNum) <= tol + 1e-9) {
        return true;
      }
    }
    return false;
  }

  const normalizedStudent = normalizeString(trimmed, config ?? undefined);
  return acceptedList.some((acc) => normalizeString(String(acc), config ?? undefined) === normalizedStudent);
}

function getAcceptedList(correctAnswer: CorrectAnswer): string[] {
  if (typeof correctAnswer === "string") return [correctAnswer];
  if (Array.isArray(correctAnswer)) return correctAnswer.map(String);
  if (correctAnswer && typeof correctAnswer === "object") {
    const obj = correctAnswer as Record<string, unknown>;
    const rawList = obj.accepted ?? obj.acceptedAnswers;
    if (Array.isArray(rawList)) return rawList.map(String);
  }
  return [];
}

function getExpectedSingleOptionId(correctAnswer: CorrectAnswer): string {
  if (typeof correctAnswer === "string") return correctAnswer.trim();
  if (correctAnswer && typeof correctAnswer === "object" && !Array.isArray(correctAnswer)) {
    const obj = correctAnswer as Record<string, unknown>;
    if (typeof obj.optionId === "string") return obj.optionId.trim();
  }
  return "";
}

function hasStudentAnswered(q: SnapshotQuestion, answer: AnswerData | null | undefined): boolean {
  if (!answer) return false;
  switch (q.questionType) {
    case "SINGLE_CHOICE":
      return Boolean((answer as { selectedOptionId?: string | null }).selectedOptionId);
    case "MULTIPLE_CHOICE":
      return Array.isArray((answer as { selectedOptionIds?: string[] }).selectedOptionIds) &&
        (answer as { selectedOptionIds: string[] }).selectedOptionIds.length > 0;
    case "TRUE_FALSE": {
      const st = (answer as { statements?: Record<string, boolean | null> }).statements;
      return Boolean(st && Object.values(st).some((v) => v === true || v === false));
    }
    case "SHORT_ANSWER":
    case "ESSAY":
      return Boolean((answer as { text?: string }).text?.trim());
    case "FILL_IN_BLANK": {
      const blanks = (answer as { blanks?: Record<string, string> }).blanks;
      return Boolean(blanks && Object.values(blanks).some((v) => String(v ?? "").trim().length > 0));
    }
    case "MATCHING": {
      const pairs = (answer as { pairs?: Record<string, string> }).pairs;
      return Boolean(pairs && Object.values(pairs).some((v) => Boolean(v)));
    }
    default:
      return false;
  }
}

export function gradeSingleQuestion(
  q: SnapshotQuestion,
  answer: AnswerData | null | undefined,
  manualGrade?: { score: number; feedback: string | null }
): Omit<QuestionBreakdownItem, "orderIndex"> {
  const maxScore = q.points;

  if (q.questionType === "ESSAY") {
    if (manualGrade) {
      const clamped = Math.min(maxScore, Math.max(0, manualGrade.score));
      const outcome =
        clamped >= maxScore - 1e-6
          ? "CORRECT"
          : clamped > 0
            ? "PARTIAL"
            : "INCORRECT";
      return {
        questionId: q.questionId,
        questionType: q.questionType,
        maxScore,
        earnedScore: roundScore(clamped, 2),
        outcome,
        studentAnswer: answer ?? null,
        manualFeedback: manualGrade.feedback,
      };
    }
    return {
      questionId: q.questionId,
      questionType: q.questionType,
      maxScore,
      earnedScore: 0,
      outcome: "PENDING_MANUAL",
      studentAnswer: answer ?? null,
      manualFeedback: null,
    };
  }

  if (!hasStudentAnswered(q, answer)) {
    return {
      questionId: q.questionId,
      questionType: q.questionType,
      maxScore,
      earnedScore: 0,
      outcome: "UNANSWERED",
      studentAnswer: answer ?? null,
    };
  }

  const cfg = q.gradingConfig;

  switch (q.questionType) {
    case "SINGLE_CHOICE": {
      const selected = String(
        (answer as { selectedOptionId?: string | null }).selectedOptionId ?? ""
      ).trim();
      const expected = getExpectedSingleOptionId(q.correctAnswer);
      const correct =
        Boolean(expected) &&
        (selected === expected || selected.toLowerCase() === expected.toLowerCase());
      return {
        questionId: q.questionId,
        questionType: q.questionType,
        maxScore,
        earnedScore: correct ? maxScore : 0,
        outcome: correct ? "CORRECT" : "INCORRECT",
        studentAnswer: answer ?? null,
      };
    }

    case "MULTIPLE_CHOICE": {
      const selected = new Set((answer as { selectedOptionIds?: string[] }).selectedOptionIds ?? []);
      const expectedList = Array.isArray(q.correctAnswer) ? q.correctAnswer.map(String) : [];
      const expected = new Set(expectedList);

      if (expected.size === 0) {
        return {
          questionId: q.questionId,
          questionType: q.questionType,
          maxScore,
          earnedScore: 0,
          outcome: "INCORRECT",
          studentAnswer: answer ?? null,
        };
      }

      if (cfg?.mode === "PARTIAL") {
        let correctSelected = 0;
        let wrongSelected = 0;
        for (const id of selected) {
          if (expected.has(id)) correctSelected++;
          else wrongSelected++;
        }
        const net = Math.max(0, correctSelected - wrongSelected);
        const ratio = net / expected.size;
        const earned = roundScore(maxScore * ratio, 4);
        const outcome =
          ratio >= 0.9999 ? "CORRECT" : earned > 0 ? "PARTIAL" : "INCORRECT";
        return {
          questionId: q.questionId,
          questionType: q.questionType,
          maxScore,
          earnedScore: earned,
          outcome,
          studentAnswer: answer ?? null,
        };
      }

      const exact =
        selected.size === expected.size &&
        Array.from(expected).every((id) => selected.has(id));
      return {
        questionId: q.questionId,
        questionType: q.questionType,
        maxScore,
        earnedScore: exact ? maxScore : 0,
        outcome: exact ? "CORRECT" : "INCORRECT",
        studentAnswer: answer ?? null,
      };
    }

    case "TRUE_FALSE": {
      const expectedMap =
        q.correctAnswer && typeof q.correctAnswer === "object" && !Array.isArray(q.correctAnswer)
          ? (q.correctAnswer as Record<string, boolean>)
          : {};
      const studentMap = (answer as { statements?: Record<string, boolean | null> }).statements ?? {};
      const keys = Object.keys(expectedMap);
      if (keys.length === 0) {
        return {
          questionId: q.questionId,
          questionType: q.questionType,
          maxScore,
          earnedScore: 0,
          outcome: "INCORRECT",
          studentAnswer: answer ?? null,
        };
      }

      let matched = 0;
      for (const k of keys) {
        const studentVal =
          studentMap[k] ?? studentMap[k.toLowerCase()] ?? studentMap[k.toUpperCase()];
        if (studentVal === expectedMap[k]) {
          matched++;
        }
      }

      const mode = cfg?.mode ?? "VIETNAM_STANDARD";
      let ratio = 0;
      if (mode === "ALL_OR_NOTHING") {
        ratio = matched === keys.length ? 1 : 0;
      } else if (mode === "PER_STATEMENT") {
        ratio = matched / keys.length;
      } else {
        // Vietnam MOET 2025 standard for 4-statement True/False: 1->10%, 2->25%, 3->50%, 4->100%
        if (keys.length === 4) {
          const table: Record<number, number> = { 0: 0, 1: 0.1, 2: 0.25, 3: 0.5, 4: 1 };
          ratio = table[matched] ?? 0;
        } else {
          ratio = matched / keys.length;
        }
      }

      const earned = roundScore(maxScore * ratio, 4);
      const outcome =
        matched === keys.length ? "CORRECT" : earned > 0 ? "PARTIAL" : "INCORRECT";
      return {
        questionId: q.questionId,
        questionType: q.questionType,
        maxScore,
        earnedScore: earned,
        outcome,
        studentAnswer: answer ?? null,
      };
    }

    case "SHORT_ANSWER": {
      const studentText = (answer as { text?: string }).text ?? "";
      const accepted = getAcceptedList(q.correctAnswer);
      const ok = accepted.length > 0 && matchesAcceptedValue(studentText, accepted, cfg);
      return {
        questionId: q.questionId,
        questionType: q.questionType,
        maxScore,
        earnedScore: ok ? maxScore : 0,
        outcome: ok ? "CORRECT" : "INCORRECT",
        studentAnswer: answer ?? null,
      };
    }

    case "FILL_IN_BLANK": {
      const studentBlanks = (answer as { blanks?: Record<string, string> }).blanks ?? {};
      const expectedMap =
        q.correctAnswer && typeof q.correctAnswer === "object" && !Array.isArray(q.correctAnswer)
          ? (q.correctAnswer as Record<string, string[]>)
          : {};

      const blankConfigs = new Map((cfg?.blanks ?? []).map((b) => [b.id, b]));
      const blankIds = Object.keys(expectedMap);
      if (blankIds.length === 0) {
        return {
          questionId: q.questionId,
          questionType: q.questionType,
          maxScore,
          earnedScore: 0,
          outcome: "INCORRECT",
          studentAnswer: answer ?? null,
        };
      }

      let matched = 0;
      for (const bid of blankIds) {
        const bCfg = blankConfigs.get(bid);
        const accepted = bCfg?.acceptedAnswers?.length
          ? bCfg.acceptedAnswers
          : Array.isArray(expectedMap[bid])
            ? expectedMap[bid].map(String)
            : [String(expectedMap[bid])];
        const studentVal = String(studentBlanks[bid] ?? "");
        if (matchesAcceptedValue(studentVal, accepted, bCfg ?? cfg)) {
          matched++;
        }
      }

      const mode = cfg?.mode ?? "PARTIAL";
      const ratio =
        mode === "ALL_OR_NOTHING"
          ? matched === blankIds.length
            ? 1
            : 0
          : matched / blankIds.length;
      const earned = roundScore(maxScore * ratio, 4);
      const outcome =
        matched === blankIds.length ? "CORRECT" : earned > 0 ? "PARTIAL" : "INCORRECT";
      return {
        questionId: q.questionId,
        questionType: q.questionType,
        maxScore,
        earnedScore: earned,
        outcome,
        studentAnswer: answer ?? null,
      };
    }

    case "MATCHING": {
      const studentPairs = (answer as { pairs?: Record<string, string> }).pairs ?? {};
      const expectedPairs =
        q.correctAnswer && typeof q.correctAnswer === "object" && !Array.isArray(q.correctAnswer)
          ? (q.correctAnswer as Record<string, string>)
          : {};
      const leftIds = Object.keys(expectedPairs);
      if (leftIds.length === 0) {
        return {
          questionId: q.questionId,
          questionType: q.questionType,
          maxScore,
          earnedScore: 0,
          outcome: "INCORRECT",
          studentAnswer: answer ?? null,
        };
      }

      let matched = 0;
      for (const lid of leftIds) {
        if (studentPairs[lid] && studentPairs[lid] === expectedPairs[lid]) {
          matched++;
        }
      }

      const mode = cfg?.mode ?? "PARTIAL";
      const ratio =
        mode === "ALL_OR_NOTHING"
          ? matched === leftIds.length
            ? 1
            : 0
          : matched / leftIds.length;
      const earned = roundScore(maxScore * ratio, 4);
      const outcome =
        matched === leftIds.length ? "CORRECT" : earned > 0 ? "PARTIAL" : "INCORRECT";
      return {
        questionId: q.questionId,
        questionType: q.questionType,
        maxScore,
        earnedScore: earned,
        outcome,
        studentAnswer: answer ?? null,
      };
    }
  }
}

export function gradeSession(input: GradeSessionInput): GradeSessionOutput {
  const precision = input.roundingPrecision ?? 2;
  const breakdown: QuestionBreakdownItem[] = [];

  let autoRaw = 0;
  let manualRaw = 0;
  let maxRaw = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let partialCount = 0;
  let unansweredCount = 0;
  let essayCount = 0;
  let hasPendingManual = false;

  for (const q of input.questions) {
    maxRaw += q.points;
    const answer = input.answersByQuestionId.get(q.questionId);
    const manualGrade = input.manualGradesByQuestionId?.get(q.questionId);
    const graded = gradeSingleQuestion(q, answer, manualGrade);

    breakdown.push({
      ...graded,
      orderIndex: q.orderIndex,
    });

    if (q.questionType === "ESSAY") {
      essayCount++;
      if (graded.outcome === "PENDING_MANUAL") {
        hasPendingManual = true;
      } else {
        manualRaw += graded.earnedScore;
      }
    } else {
      autoRaw += graded.earnedScore;
    }

    switch (graded.outcome) {
      case "CORRECT":
        correctCount++;
        break;
      case "INCORRECT":
        incorrectCount++;
        break;
      case "PARTIAL":
        partialCount++;
        break;
      case "UNANSWERED":
        unansweredCount++;
        break;
      case "PENDING_MANUAL":
        break;
    }
  }

  const automaticScore = roundScore(autoRaw, precision);
  const manualScore = roundScore(manualRaw, precision);
  const totalScore = roundScore(autoRaw + manualRaw, precision);
  const maxScore = roundScore(maxRaw, precision);

  let gradingStatus: GradingStatus = "AUTO_GRADED";
  if (essayCount > 0) {
    gradingStatus = hasPendingManual ? "PENDING_MANUAL" : "GRADED";
  }

  return {
    automaticScore,
    manualScore,
    totalScore,
    maxScore,
    correctCount,
    incorrectCount,
    partialCount,
    unansweredCount,
    essayCount,
    gradingStatus,
    breakdown,
  };
}

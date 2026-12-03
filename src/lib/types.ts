export type UserRole = "ADMIN" | "STUDENT";
export type UserStatus = "ACTIVE" | "LOCKED" | "DISABLED";

export type QuestionType =
  | "SINGLE_CHOICE"
  | "MULTIPLE_CHOICE"
  | "TRUE_FALSE"
  | "SHORT_ANSWER"
  | "FILL_IN_BLANK"
  | "MATCHING"
  | "ESSAY";

export type DifficultyLevel =
  | "RECOGNITION"
  | "COMPREHENSION"
  | "APPLICATION"
  | "HIGH_APPLICATION";

export type QuestionStatus = "ACTIVE" | "DRAFT" | "ARCHIVED";

export type ExamStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "OPEN"
  | "ENDED"
  | "CLOSED"
  | "CANCELLED";

export type ResultPolicy =
  | "IMMEDIATE"
  | "AFTER_EXAM_END"
  | "AFTER_MANUAL_GRADING"
  | "HIDDEN";

export type AnswerReviewPolicy =
  | "NONE"
  | "SELECTED_ONLY"
  | "WITH_CORRECT_ANSWER"
  | "WITH_EXPLANATION";

export type LateJoinPolicy = "CLAMP_TO_END" | "FULL_DURATION_CAPPED";
export type AccessMode = "PUBLIC" | "ASSIGNED" | "ACCESS_CODE";

export type SessionStatus =
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "EXPIRED"
  | "AUTO_SUBMITTED";

export type GradingStatus = "AUTO_GRADED" | "PENDING_MANUAL" | "GRADED";

export interface MediaAttachment {
  url: string;
  caption?: string;
  alt?: string;
}

export interface CodeSnippet {
  language: string;
  code: string;
}

export interface ChoiceOption {
  id: string;
  label?: string;
  text: string;
}

export interface TrueFalseStatement {
  id: string;
  label: string; // "a", "b", "c", "d"
  text: string;
}

export interface MatchingColumnItem {
  id: string;
  text: string;
}

export interface MatchingOptions {
  left: MatchingColumnItem[];
  right: MatchingColumnItem[];
}

export interface FillBlankSlot {
  id: string;
  acceptedAnswers: string[];
  tolerance?: number | null;
  caseSensitive?: boolean;
  isNumeric?: boolean;
}

export interface GradingConfig {
  mode?: "ALL_OR_NOTHING" | "PARTIAL" | "VIETNAM_STANDARD" | "PER_STATEMENT";
  caseSensitive?: boolean;
  trimWhitespace?: boolean;
  collapseSpaces?: boolean;
  isNumeric?: boolean;
  tolerance?: number;
  blanks?: FillBlankSlot[];
  rubric?: string;
}

export type QuestionOptions =
  | ChoiceOption[]
  | TrueFalseStatement[]
  | MatchingOptions
  | { blankIds: string[] }
  | null;

export type CorrectAnswer =
  | string // SINGLE_CHOICE optionId
  | string[] // MULTIPLE_CHOICE optionIds or SHORT_ANSWER accepted values
  | Record<string, boolean> // TRUE_FALSE { a: true, b: false }
  | Record<string, string[]> // FILL_IN_BLANK { "1": ["..."] }
  | Record<string, string> // MATCHING { leftId: rightId }
  | { accepted: string[] }
  | null;

export type AnswerData =
  | { selectedOptionId: string | null } // SINGLE_CHOICE
  | { selectedOptionIds: string[] } // MULTIPLE_CHOICE
  | { statements: Record<string, boolean | null> } // TRUE_FALSE
  | { text: string } // SHORT_ANSWER or ESSAY
  | { blanks: Record<string, string> } // FILL_IN_BLANK
  | { pairs: Record<string, string> }; // MATCHING

export interface QuestionRecord {
  id: string;
  subjectId: string;
  subjectName?: string;
  subjectSlug?: string;
  questionBankId: string | null;
  grade: string;
  chapter: string;
  topic: string;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  content: string;
  media: MediaAttachment[];
  codeSnippet: CodeSnippet | null;
  options: QuestionOptions;
  correctAnswer: CorrectAnswer;
  gradingConfig: GradingConfig | null;
  explanation: string | null;
  defaultPoints: number;
  groupKey: string | null;
  status: QuestionStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SnapshotQuestion {
  questionId: string;
  orderIndex: number;
  points: number;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  chapter: string;
  topic: string;
  content: string;
  media: MediaAttachment[];
  codeSnippet: CodeSnippet | null;
  options: QuestionOptions;
  correctAnswer: CorrectAnswer;
  gradingConfig: GradingConfig | null;
  explanation: string | null;
  groupKey: string | null;
}

export interface StudentExamQuestion {
  questionId: string;
  orderIndex: number;
  points?: number;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  chapter: string;
  topic: string;
  content: string;
  media: MediaAttachment[];
  codeSnippet: CodeSnippet | null;
  options: QuestionOptions;
  blankCount?: number;
  groupKey: string | null;
}

export interface SiteSettings {
  id: string;
  brandName: string;
  tagline: string;
  primaryColor: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  allowRegistration: boolean;
  defaultLateJoinPolicy: LateJoinPolicy;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  studentCode: string | null;
  fullName: string;
  email: string;
  role: UserRole;
  className: string | null;
  grade: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  createdAt: string;
}

export interface QuestionBreakdownItem {
  questionId: string;
  orderIndex: number;
  questionType: QuestionType;
  maxScore: number;
  earnedScore: number;
  outcome: "CORRECT" | "INCORRECT" | "PARTIAL" | "UNANSWERED" | "PENDING_MANUAL";
  studentAnswer: AnswerData | null;
  manualFeedback?: string | null;
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: "Trắc nghiệm 1 đáp án",
  MULTIPLE_CHOICE: "Trắc nghiệm nhiều đáp án",
  TRUE_FALSE: "Đúng / Sai nhiều ý",
  SHORT_ANSWER: "Trả lời ngắn",
  FILL_IN_BLANK: "Điền khuyết",
  MATCHING: "Ghép đôi",
  ESSAY: "Tự luận",
};

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  RECOGNITION: "Nhận biết",
  COMPREHENSION: "Thông hiểu",
  APPLICATION: "Vận dụng",
  HIGH_APPLICATION: "Vận dụng cao",
};

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  DRAFT: "Bản nháp",
  SCHEDULED: "Đã lên lịch",
  OPEN: "Đang diễn ra",
  ENDED: "Đã kết thúc",
  CLOSED: "Đã đóng",
  CANCELLED: "Đã hủy",
};

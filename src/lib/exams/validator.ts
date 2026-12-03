import type { SnapshotQuestion } from "@/lib/types";

export interface ExamPublishValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateExamForPublish(params: {
  title: string;
  durationMinutes: number;
  totalPoints: number;
  examStartAt: string | null;
  examEndAt: string | null;
  questions: SnapshotQuestion[];
}): ExamPublishValidationResult {
  const errors: string[] = [];

  if (!params.title?.trim()) {
    errors.push("Đề thi chưa có tên.");
  }
  if (!Number.isFinite(params.durationMinutes) || params.durationMinutes <= 0) {
    errors.push("Thời gian làm bài phải lớn hơn 0 phút.");
  }
  if (!Number.isFinite(params.totalPoints) || params.totalPoints <= 0) {
    errors.push("Tổng điểm đề thi phải lớn hơn 0.");
  }
  if (params.examStartAt && params.examEndAt) {
    const start = new Date(params.examStartAt).getTime();
    const end = new Date(params.examEndAt).getTime();
    if (!Number.isNaN(start) && !Number.isNaN(end) && end <= start) {
      errors.push("Thời gian kết thúc kỳ thi phải sau thời gian bắt đầu.");
    }
  }
  if (!params.questions || params.questions.length === 0) {
    errors.push("Đề thi phải có ít nhất 1 câu hỏi trước khi xuất bản.");
  }

  for (let i = 0; i < params.questions.length; i++) {
    const q = params.questions[i];
    const label = `Câu ${i + 1}`;
    if (!q.content?.trim()) {
      errors.push(`${label}: Thiếu nội dung câu hỏi.`);
    }
    if (!Number.isFinite(q.points) || q.points <= 0) {
      errors.push(`${label}: Điểm số phải lớn hơn 0.`);
    }
    if (q.questionType === "SINGLE_CHOICE") {
      if (typeof q.correctAnswer !== "string" || !q.correctAnswer) {
        errors.push(`${label}: Thiếu đáp án đúng (trắc nghiệm 1 đáp án).`);
      }
    } else if (q.questionType === "MULTIPLE_CHOICE") {
      if (!Array.isArray(q.correctAnswer) || q.correctAnswer.length === 0) {
        errors.push(`${label}: Thiếu đáp án đúng (trắc nghiệm nhiều đáp án).`);
      }
    } else if (q.questionType === "TRUE_FALSE") {
      if (
        !q.correctAnswer ||
        typeof q.correctAnswer !== "object" ||
        Object.keys(q.correctAnswer).length === 0
      ) {
        errors.push(`${label}: Thiếu đáp án Đúng/Sai cho các ý.`);
      }
    } else if (q.questionType === "SHORT_ANSWER") {
      const hasList = Array.isArray(q.correctAnswer) && q.correctAnswer.length > 0;
      const hasStr = typeof q.correctAnswer === "string" && q.correctAnswer.trim().length > 0;
      const hasObj =
        q.correctAnswer &&
        typeof q.correctAnswer === "object" &&
        "accepted" in q.correctAnswer &&
        Array.isArray((q.correctAnswer as { accepted?: string[] }).accepted) &&
        (q.correctAnswer as { accepted: string[] }).accepted.length > 0;
      if (!hasList && !hasStr && !hasObj) {
        errors.push(`${label}: Thiếu đáp án chuẩn (trả lời ngắn).`);
      }
    } else if (q.questionType === "FILL_IN_BLANK") {
      if (
        !q.correctAnswer ||
        typeof q.correctAnswer !== "object" ||
        Object.keys(q.correctAnswer).length === 0
      ) {
        errors.push(`${label}: Thiếu đáp án cho ô trống (điền khuyết).`);
      }
    } else if (q.questionType === "MATCHING") {
      if (
        !q.correctAnswer ||
        typeof q.correctAnswer !== "object" ||
        Object.keys(q.correctAnswer).length === 0
      ) {
        errors.push(`${label}: Thiếu cặp ghép đúng.`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

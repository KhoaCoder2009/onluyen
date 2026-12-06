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
import { hashAccessCode } from "@/lib/auth/password";
import { shuffleSnapshotQuestions } from "@/lib/exams/shuffle";
import { gradeSession } from "@/lib/grading/engine";
import { createNotification } from "@/lib/notifications";
import type {
  AccessMode,
  AnswerData,
  AnswerReviewPolicy,
  AuthUser,
  ExamStatus,
  LateJoinPolicy,
  ResultPolicy,
  SessionStatus,
  SnapshotQuestion,
} from "@/lib/types";

export interface ExamRow {
  id: string;
  title: string;
  slug: string;
  subject_id: string;
  subject_name?: string;
  subject_slug?: string;
  grade: string;
  exam_type: string;
  description: string;
  rules: string;
  duration_minutes: number;
  total_points: number;
  rounding_precision: number;
  attempt_limit: number;
  shuffle_questions: unknown;
  shuffle_options: unknown;
  show_question_points: unknown;
  result_policy: ResultPolicy;
  answer_review_policy: AnswerReviewPolicy;
  late_join_policy: LateJoinPolicy;
  access_mode: AccessMode;
  exam_start_at: string | null;
  exam_end_at: string | null;
  status: ExamStatus;
  generation_mode: "MANUAL" | "AUTO";
  created_at: string;
  updated_at: string;
}

export function computeEffectiveExamStatus(exam: {
  status: ExamStatus;
  exam_start_at: string | null;
  exam_end_at: string | null;
}): ExamStatus {
  if (exam.status === "DRAFT" || exam.status === "CLOSED" || exam.status === "CANCELLED") {
    return exam.status;
  }
  const now = Date.now();
  const startMs = exam.exam_start_at ? new Date(exam.exam_start_at).getTime() : null;
  const endMs = exam.exam_end_at ? new Date(exam.exam_end_at).getTime() : null;

  if (endMs !== null && !Number.isNaN(endMs) && now >= endMs) {
    return "ENDED";
  }
  if (startMs !== null && !Number.isNaN(startMs) && now < startMs) {
    return "SCHEDULED";
  }
  if (exam.status === "SCHEDULED" && (startMs === null || now >= startMs)) {
    return "OPEN";
  }
  return exam.status;
}

export async function checkStudentExamEligibility(
  exam: ExamRow,
  user: AuthUser | null,
  accessCode?: string | null
): Promise<{
  eligible: boolean;
  effectiveStatus: ExamStatus;
  activeSessionId: string | null;
  attemptsUsed: number;
  attemptsRemaining: number;
  reason: string | null;
  requiresAccessCode: boolean;
}> {
  const effectiveStatus = computeEffectiveExamStatus(exam);
  const requiresAccessCode = exam.access_mode === "ACCESS_CODE";

  if (!user) {
    return {
      eligible: false,
      effectiveStatus,
      activeSessionId: null,
      attemptsUsed: 0,
      attemptsRemaining: exam.attempt_limit,
      reason: "Vui lòng đăng nhập để tham gia bài thi.",
      requiresAccessCode,
    };
  }

  if (user.status !== "ACTIVE") {
    return {
      eligible: false,
      effectiveStatus,
      activeSessionId: null,
      attemptsUsed: 0,
      attemptsRemaining: 0,
      reason: "Tài khoản đang bị khóa hoặc vô hiệu hóa.",
      requiresAccessCode,
    };
  }

  const sessions = await query<{ id: string; status: SessionStatus; expires_at: string }>(
    `SELECT id, status, expires_at
     FROM exam_sessions
     WHERE exam_id = $1 AND student_id = $2
     ORDER BY attempt_number DESC`,
    [exam.id, user.id]
  );

  const activeSession = sessions.find(
    (s) => s.status === "IN_PROGRESS" && new Date(s.expires_at).getTime() > Date.now()
  );

  const attemptsUsed = sessions.length;
  const attemptsRemaining = Math.max(0, exam.attempt_limit - attemptsUsed);

  if (activeSession) {
    return {
      eligible: true,
      effectiveStatus,
      activeSessionId: activeSession.id,
      attemptsUsed,
      attemptsRemaining,
      reason: null,
      requiresAccessCode: false,
    };
  }

  if (effectiveStatus === "DRAFT" || effectiveStatus === "CANCELLED" || effectiveStatus === "CLOSED") {
    return {
      eligible: false,
      effectiveStatus,
      activeSessionId: null,
      attemptsUsed,
      attemptsRemaining,
      reason: "Kỳ thi hiện đã đóng hoặc chưa được phát hành.",
      requiresAccessCode,
    };
  }

  if (effectiveStatus === "SCHEDULED") {
    return {
      eligible: false,
      effectiveStatus,
      activeSessionId: null,
      attemptsUsed,
      attemptsRemaining,
      reason: "Kỳ thi chưa tới giờ mở đề.",
      requiresAccessCode,
    };
  }

  if (effectiveStatus === "ENDED") {
    return {
      eligible: false,
      effectiveStatus,
      activeSessionId: null,
      attemptsUsed,
      attemptsRemaining,
      reason: "Kỳ thi đã hết thời hạn tham gia.",
      requiresAccessCode,
    };
  }

  if (attemptsRemaining <= 0) {
    return {
      eligible: false,
      effectiveStatus,
      activeSessionId: null,
      attemptsUsed,
      attemptsRemaining: 0,
      reason: `Bạn đã sử dụng hết ${exam.attempt_limit} lượt làm bài cho phép.`,
      requiresAccessCode,
    };
  }

  if (exam.access_mode === "ASSIGNED" && user.role !== "ADMIN") {
    const enrolled = await queryOne<{ id: string }>(
      `SELECT id FROM exam_enrollments
       WHERE exam_id = $1 AND (student_id = $2 OR (class_name IS NOT NULL AND class_name = $3))
       LIMIT 1`,
      [exam.id, user.id, user.className ?? "__NONE__"]
    );
    if (!enrolled) {
      return {
        eligible: false,
        effectiveStatus,
        activeSessionId: null,
        attemptsUsed,
        attemptsRemaining,
        reason: "Đây là kỳ thi riêng tư. Bạn chưa nằm trong danh sách thí sinh được cấp quyền.",
        requiresAccessCode: false,
      };
    }
  }

  if (exam.access_mode === "ACCESS_CODE" && user.role !== "ADMIN") {
    if (!accessCode?.trim()) {
      return {
        eligible: false,
        effectiveStatus,
        activeSessionId: null,
        attemptsUsed,
        attemptsRemaining,
        reason: "Vui lòng nhập mã dự thi hợp lệ để mở đề.",
        requiresAccessCode: true,
      };
    }
    const codeHash = hashAccessCode(accessCode);
    const codeRow = await queryOne<{
      id: string;
      expires_at: string | null;
      max_uses: number | null;
      current_uses: number;
      is_active: unknown;
    }>(
      `SELECT id, expires_at, max_uses, current_uses, is_active
       FROM exam_access_codes
       WHERE exam_id = $1 AND code_hash = $2`,
      [exam.id, codeHash]
    );
    if (!codeRow || !toBool(codeRow.is_active)) {
      return {
        eligible: false,
        effectiveStatus,
        activeSessionId: null,
        attemptsUsed,
        attemptsRemaining,
        reason: "Mã dự thi không chính xác hoặc đã bị vô hiệu hóa.",
        requiresAccessCode: true,
      };
    }
    if (codeRow.expires_at && Date.now() > new Date(codeRow.expires_at).getTime()) {
      return {
        eligible: false,
        effectiveStatus,
        activeSessionId: null,
        attemptsUsed,
        attemptsRemaining,
        reason: "Mã dự thi đã hết hạn sử dụng.",
        requiresAccessCode: true,
      };
    }
    if (codeRow.max_uses !== null && codeRow.current_uses >= codeRow.max_uses) {
      return {
        eligible: false,
        effectiveStatus,
        activeSessionId: null,
        attemptsUsed,
        attemptsRemaining,
        reason: "Mã dự thi đã đạt giới hạn lượt sử dụng.",
        requiresAccessCode: true,
      };
    }
  }

  return {
    eligible: true,
    effectiveStatus,
    activeSessionId: null,
    attemptsUsed,
    attemptsRemaining,
    reason: null,
    requiresAccessCode,
  };
}

export async function startOrResumeExamSession(params: {
  examId: string;
  user: AuthUser;
  accessCode?: string | null;
}): Promise<{ sessionId: string; resumed: boolean }> {
  return withTransaction(async (tx) => {
    const exam = await tx.queryOne<ExamRow>(
      `SELECT * FROM exams WHERE id = $1`,
      [params.examId]
    );
    if (!exam) {
      throw new Error("Không tìm thấy đề thi.");
    }

    const effectiveStatus = computeEffectiveExamStatus(exam);
    const existingSessions = await tx.query<{
      id: string;
      status: SessionStatus;
      expires_at: string;
      attempt_number: number;
    }>(
      `SELECT id, status, expires_at, attempt_number
       FROM exam_sessions
       WHERE exam_id = $1 AND student_id = $2
       ORDER BY attempt_number DESC`,
      [exam.id, params.user.id]
    );

    const inProgress = existingSessions.find((s) => s.status === "IN_PROGRESS");
    if (inProgress) {
      if (new Date(inProgress.expires_at).getTime() > Date.now()) {
        return { sessionId: inProgress.id, resumed: true };
      }
      // Expired active session should be finalized before checking attempt limit
      await finalizeSessionInsideTx(tx, inProgress.id, "AUTO_SUBMITTED", null);
    }

    if (params.user.status !== "ACTIVE") {
      throw new Error("Tài khoản đã bị khóa, không thể tham gia kỳ thi mới.");
    }
    if (effectiveStatus !== "OPEN") {
      throw new Error("Kỳ thi hiện không ở trạng thái mở để bắt đầu làm bài.");
    }

    const attemptsUsed = existingSessions.length;
    if (attemptsUsed >= exam.attempt_limit) {
      throw new Error(`Bạn đã sử dụng hết ${exam.attempt_limit} lượt dự thi.`);
    }

    if (exam.access_mode === "ASSIGNED" && params.user.role !== "ADMIN") {
      const enrolled = await tx.queryOne<{ id: string }>(
        `SELECT id FROM exam_enrollments
         WHERE exam_id = $1 AND (student_id = $2 OR (class_name IS NOT NULL AND class_name = $3))
         LIMIT 1`,
        [exam.id, params.user.id, params.user.className ?? "__NONE__"]
      );
      if (!enrolled) {
        throw new Error("Bạn không có quyền truy cập kỳ thi riêng tư này.");
      }
    }

    if (exam.access_mode === "ACCESS_CODE" && params.user.role !== "ADMIN") {
      if (!params.accessCode?.trim()) {
        throw new Error("Vui lòng nhập mã dự thi.");
      }
      const codeHash = hashAccessCode(params.accessCode);
      const codeRow = await tx.queryOne<{
        id: string;
        expires_at: string | null;
        max_uses: number | null;
        current_uses: number;
        is_active: unknown;
      }>(
        `SELECT id, expires_at, max_uses, current_uses, is_active
         FROM exam_access_codes
         WHERE exam_id = $1 AND code_hash = $2`,
        [exam.id, codeHash]
      );
      if (!codeRow || !toBool(codeRow.is_active)) {
        throw new Error("Mã dự thi không hợp lệ hoặc đã bị khóa.");
      }
      if (codeRow.expires_at && Date.now() > new Date(codeRow.expires_at).getTime()) {
        throw new Error("Mã dự thi đã hết hạn.");
      }
      if (codeRow.max_uses !== null && codeRow.current_uses >= codeRow.max_uses) {
        throw new Error("Mã dự thi đã hết lượt sử dụng.");
      }
      await tx.execute(
        `UPDATE exam_access_codes SET current_uses = current_uses + 1 WHERE id = $1`,
        [codeRow.id]
      );
    }

    const eqRows = await tx.query<{ question_snapshot: string; order_index: number; points: number }>(
      `SELECT question_snapshot, order_index, points
       FROM exam_questions
       WHERE exam_id = $1
       ORDER BY order_index ASC`,
      [exam.id]
    );
    if (eqRows.length === 0) {
      throw new Error("Đề thi chưa có câu hỏi.");
    }

    const baseQuestions: SnapshotQuestion[] = eqRows.map((row) => ({
      ...parseJson<SnapshotQuestion>(row.question_snapshot, {} as SnapshotQuestion),
      orderIndex: row.order_index,
      points: Number(row.points),
    }));

    const assignedQuestions = shuffleSnapshotQuestions(
      baseQuestions,
      toBool(exam.shuffle_questions),
      toBool(exam.shuffle_options)
    );

    const nowMs = Date.now();
    const durationMs = exam.duration_minutes * 60 * 1000;
    let expiresMs = nowMs + durationMs;

    if (exam.exam_end_at) {
      const endMs = new Date(exam.exam_end_at).getTime();
      if (!Number.isNaN(endMs)) {
        // Both policies respect exam_end_at hard ceiling; CLAMP_TO_END explicitly trims late starters
        if (exam.late_join_policy === "CLAMP_TO_END" || exam.late_join_policy === "FULL_DURATION_CAPPED") {
          expiresMs = Math.min(expiresMs, endMs);
        }
      }
    }

    if (expiresMs <= nowMs) {
      throw new Error("Thời gian mở đề đã kết thúc.");
    }

    const sessionId = newId();
    const startedAt = new Date(nowMs).toISOString();
    const expiresAt = new Date(expiresMs).toISOString();
    const maxAttemptNumber = existingSessions.reduce(
      (maxVal, s) => Math.max(maxVal, Number(s.attempt_number || 0)),
      0
    );

    await tx.execute(
      `INSERT INTO exam_sessions
       (id, exam_id, student_id, attempt_number, started_at, expires_at, last_heartbeat_at, status, assigned_exam_snapshot, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'IN_PROGRESS', $8, $9)`,
      [
        sessionId,
        exam.id,
        params.user.id,
        maxAttemptNumber + 1,
        startedAt,
        expiresAt,
        startedAt,
        toJsonParam(assignedQuestions),
        startedAt,
      ]
    );

    await tx.execute(
      `INSERT INTO exam_events (id, session_id, event_type, metadata, created_at)
       VALUES ($1, $2, 'SESSION_STARTED', $3, $4)`,
      [
        newId(),
        sessionId,
        toJsonParam({ attemptNumber: attemptsUsed + 1 }),
        startedAt,
      ]
    );

    return { sessionId, resumed: false };
  });
}

async function finalizeSessionInsideTx(
  tx: Parameters<Parameters<typeof withTransaction>[0]>[0],
  sessionId: string,
  targetStatus: "SUBMITTED" | "AUTO_SUBMITTED",
  idempotencyKey: string | null
): Promise<{ resultId: string; sessionId: string; alreadySubmitted: boolean }> {
  const session = await tx.queryOne<{
    id: string;
    exam_id: string;
    student_id: string;
    status: SessionStatus;
    expires_at: string;
    assigned_exam_snapshot: string;
    submit_idempotency_key: string | null;
  }>(
    `SELECT id, exam_id, student_id, status, expires_at, assigned_exam_snapshot, submit_idempotency_key
     FROM exam_sessions
     WHERE id = $1`,
    [sessionId]
  );

  if (!session) {
    throw new Error("Không tìm thấy phiên làm bài.");
  }

  const existingResult = await tx.queryOne<{ id: string }>(
    `SELECT id FROM results WHERE session_id = $1`,
    [sessionId]
  );

  if (session.status !== "IN_PROGRESS" && existingResult) {
    return {
      resultId: existingResult.id,
      sessionId,
      alreadySubmitted: true,
    };
  }

  if (idempotencyKey) {
    const dupSession = await tx.queryOne<{ id: string }>(
      `SELECT id FROM exam_sessions WHERE submit_idempotency_key = $1`,
      [idempotencyKey]
    );
    if (dupSession && existingResult) {
      return {
        resultId: existingResult.id,
        sessionId,
        alreadySubmitted: true,
      };
    }
  }

  const exam = await tx.queryOne<{
    title: string;
    rounding_precision: number;
    result_policy: ResultPolicy;
  }>(
    `SELECT title, rounding_precision, result_policy FROM exams WHERE id = $1`,
    [session.exam_id]
  );

  const questions = parseJson<SnapshotQuestion[]>(session.assigned_exam_snapshot, []);
  const answerRows = await tx.query<{ question_id: string; answer_data: string | null }>(
    `SELECT question_id, answer_data FROM answers WHERE session_id = $1`,
    [sessionId]
  );

  const answersMap = new Map<string, AnswerData | null>();
  for (const r of answerRows) {
    answersMap.set(r.question_id, parseJson<AnswerData | null>(r.answer_data, null));
  }

  const graded = gradeSession({
    questions,
    answersByQuestionId: answersMap,
    roundingPrecision: exam?.rounding_precision ?? 2,
  });

  const now = nowIso();
  const submittedAt =
    targetStatus === "AUTO_SUBMITTED" && new Date(session.expires_at).getTime() < Date.now()
      ? session.expires_at
      : now;

  await tx.execute(
    `UPDATE exam_sessions
     SET status = $1,
         submitted_at = $2,
         submit_idempotency_key = COALESCE(submit_idempotency_key, $3)
     WHERE id = $4`,
    [targetStatus, submittedAt, idempotencyKey, sessionId]
  );

  const resultId = existingResult?.id ?? newId();
  const isPublished = exam?.result_policy !== "HIDDEN";

  if (existingResult) {
    await tx.execute(
      `UPDATE results
       SET automatic_score = $1, manual_score = $2, total_score = $3, max_score = $4,
           correct_count = $5, incorrect_count = $6, partial_count = $7,
           unanswered_count = $8, essay_count = $9, question_breakdown = $10,
           grading_status = $11, is_published = $12, graded_at = $13, updated_at = $14
       WHERE id = $15`,
      [
        graded.automaticScore,
        graded.manualScore,
        graded.totalScore,
        graded.maxScore,
        graded.correctCount,
        graded.incorrectCount,
        graded.partialCount,
        graded.unansweredCount,
        graded.essayCount,
        toJsonParam(graded.breakdown),
        graded.gradingStatus,
        isPublished,
        graded.gradingStatus === "AUTO_GRADED" ? now : null,
        now,
        resultId,
      ]
    );
  } else {
    await tx.execute(
      `INSERT INTO results
       (id, session_id, student_id, exam_id, automatic_score, manual_score, total_score, max_score,
        correct_count, incorrect_count, partial_count, unanswered_count, essay_count,
        question_breakdown, grading_status, is_published, graded_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
      [
        resultId,
        sessionId,
        session.student_id,
        session.exam_id,
        graded.automaticScore,
        graded.manualScore,
        graded.totalScore,
        graded.maxScore,
        graded.correctCount,
        graded.incorrectCount,
        graded.partialCount,
        graded.unansweredCount,
        graded.essayCount,
        toJsonParam(graded.breakdown),
        graded.gradingStatus,
        isPublished,
        graded.gradingStatus === "AUTO_GRADED" ? now : null,
        now,
        now,
      ]
    );
  }

  await tx.execute(
    `INSERT INTO exam_events (id, session_id, event_type, metadata, created_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      newId(),
      sessionId,
      targetStatus === "AUTO_SUBMITTED" ? "AUTO_SUBMITTED" : "MANUAL_SUBMITTED",
      toJsonParam({ totalScore: graded.totalScore, gradingStatus: graded.gradingStatus }),
      now,
    ]
  );

  return {
    resultId,
    sessionId,
    alreadySubmitted: false,
  };
}

export async function submitExamSession(params: {
  sessionId: string;
  trigger: "MANUAL" | "AUTO";
  idempotencyKey?: string | null;
}): Promise<{ resultId: string; sessionId: string; alreadySubmitted: boolean }> {
  const outcome = await withTransaction(async (tx) => {
    return finalizeSessionInsideTx(
      tx,
      params.sessionId,
      params.trigger === "AUTO" ? "AUTO_SUBMITTED" : "SUBMITTED",
      params.idempotencyKey ?? null
    );
  });

  if (!outcome.alreadySubmitted) {
    const info = await queryOne<{
      student_id: string;
      title: string;
      result_policy: ResultPolicy;
    }>(
      `SELECT s.student_id, e.title, e.result_policy
       FROM exam_sessions s
       INNER JOIN exams e ON e.id = s.exam_id
       WHERE s.id = $1`,
      [params.sessionId]
    );
    if (info && info.result_policy === "IMMEDIATE") {
      await createNotification({
        userId: info.student_id,
        type: "RESULT_PUBLISHED",
        title: `Đã ghi nhận bài thi: ${info.title}`,
        content: "Bài làm của bạn đã được hệ thống nộp và chấm điểm tự động.",
        linkUrl: `/exam/${params.sessionId}/result`,
      });
    }
  }

  return outcome;
}

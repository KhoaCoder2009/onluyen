"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import type { AnswerData, StudentExamQuestion } from "@/lib/types";

export type SaveState = "IDLE" | "SAVING" | "SAVED" | "ERROR" | "OFFLINE";

interface AnswerEntry {
  answerData: AnswerData | null;
  isMarked: boolean;
  clientSeq: number;
  savedAt: string;
}

interface SessionPayload {
  session: {
    id: string;
    examId: string;
    examTitle: string;
    subjectName: string;
    attemptNumber: number;
    attemptLimit?: number;
    startedAt: string;
    expiresAt: string;
    submittedAt: string | null;
    status: string;
    serverNow: string;
  };
  questions: StudentExamQuestion[];
  answers: Record<string, AnswerEntry>;
}

export function isQuestionAnswered(
  q: StudentExamQuestion,
  entry?: AnswerEntry
): boolean {
  const ans = entry?.answerData;
  if (!ans) return false;
  switch (q.questionType) {
    case "SINGLE_CHOICE":
      return Boolean((ans as { selectedOptionId?: string | null }).selectedOptionId);
    case "MULTIPLE_CHOICE":
      return (
        Array.isArray((ans as { selectedOptionIds?: string[] }).selectedOptionIds) &&
        (ans as { selectedOptionIds: string[] }).selectedOptionIds.length > 0
      );
    case "TRUE_FALSE": {
      const st = (ans as { statements?: Record<string, boolean | null> }).statements;
      return Boolean(st && Object.values(st).some((v) => v === true || v === false));
    }
    case "SHORT_ANSWER":
    case "ESSAY":
      return Boolean((ans as { text?: string }).text?.trim());
    case "FILL_IN_BLANK": {
      const bl = (ans as { blanks?: Record<string, string> }).blanks;
      return Boolean(bl && Object.values(bl).some((v) => String(v ?? "").trim().length > 0));
    }
    case "MATCHING": {
      const pr = (ans as { pairs?: Record<string, string> }).pairs;
      return Boolean(pr && Object.values(pr).some((v) => Boolean(v)));
    }
    default:
      return false;
  }
}

export function useExamRoom(sessionId: string) {
  const router = useRouter();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<SessionPayload["session"] | null>(null);
  const [questions, setQuestions] = useState<StudentExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, AnswerEntry>>({});
  const [visitedIds, setVisitedIds] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [saveState, setSaveState] = useState<SaveState>("IDLE");
  const [isOnline, setIsOnline] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const serverOffsetRef = useRef<number>(0);
  const seqRef = useRef<Record<string, number>>({});
  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pendingQueueRef = useRef<Record<string, AnswerEntry>>({});
  const answersRef = useRef<Record<string, AnswerEntry>>({});
  const warnedRef = useRef<{ m10: boolean; m5: boolean; m1: boolean }>({
    m10: false,
    m5: false,
    m1: false,
  });
  const submitLockRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(`sub-${sessionId}-${Date.now()}`);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const sendEvent = useCallback(
    async (eventType: string, metadata?: Record<string, unknown>) => {
      try {
        await fetch(`/api/sessions/${sessionId}/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventType, metadata }),
        });
      } catch {
        // Ignore non-critical telemetry failure
      }
    },
    [sessionId]
  );

  const persistToLocalBackup = useCallback(
    (map: Record<string, AnswerEntry>) => {
      try {
        localStorage.setItem(`examhub_draft_${sessionId}`, JSON.stringify(map));
      } catch {
        // Ignore quota errors
      }
    },
    [sessionId]
  );

  const pushAnswerToServer = useCallback(
    async (questionId: string, entry: AnswerEntry): Promise<boolean> => {
      setSaveState(navigator.onLine ? "SAVING" : "OFFLINE");
      try {
        const res = await fetch(`/api/sessions/${sessionId}/answers`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId,
            answerData: entry.answerData,
            isMarked: entry.isMarked,
            clientSeq: entry.clientSeq,
          }),
        });

        if (res.status === 409) {
          // Session was submitted or expired elsewhere
          router.replace(`/exam/${sessionId}/result`);
          return false;
        }
        if (!res.ok) {
          throw new Error("Save failed");
        }

        const currentPending = pendingQueueRef.current[questionId];
        if (!currentPending || currentPending.clientSeq <= entry.clientSeq) {
          delete pendingQueueRef.current[questionId];
        }

        if (Object.keys(pendingQueueRef.current).length === 0) {
          setSaveState("SAVED");
        }
        return true;
      } catch {
        pendingQueueRef.current[questionId] = entry;
        setSaveState(navigator.onLine ? "ERROR" : "OFFLINE");
        return false;
      }
    },
    [router, sessionId]
  );

  const flushPending = useCallback(async () => {
    // Cancel pending debounces and push them immediately
    for (const [qid, timer] of Object.entries(debounceTimersRef.current)) {
      clearTimeout(timer);
      delete debounceTimersRef.current[qid];
      const latest = answersRef.current[qid];
      if (latest) pendingQueueRef.current[qid] = latest;
    }

    const entries = Object.entries(pendingQueueRef.current);
    if (entries.length === 0) return;

    await Promise.all(entries.map(([qid, entry]) => pushAnswerToServer(qid, entry)));
  }, [pushAnswerToServer]);

  // Initial load & recovery
  useEffect(() => {
    let active = true;
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

    fetch(`/api/sessions/${sessionId}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Không thể mở phòng thi.");
        return data as SessionPayload;
      })
      .then((data) => {
        if (!active) return;

        if (data.session.status !== "IN_PROGRESS") {
          router.replace(`/exam/${sessionId}/result`);
          return;
        }

        const serverNowMs = new Date(data.session.serverNow).getTime();
        serverOffsetRef.current = serverNowMs - Date.now();

        // Restore seq numbers & merge any newer unsynced local draft if page crashed offline
        let merged = { ...data.answers };
        try {
          const rawDraft = localStorage.getItem(`examhub_draft_${sessionId}`);
          if (rawDraft) {
            const draft = JSON.parse(rawDraft) as Record<string, AnswerEntry>;
            for (const [qid, dEntry] of Object.entries(draft)) {
              const srv = merged[qid];
              if (!srv || dEntry.clientSeq > srv.clientSeq) {
                merged[qid] = dEntry;
                pendingQueueRef.current[qid] = dEntry;
              }
            }
          }
        } catch {
          // ignore invalid draft
        }

        for (const [qid, entry] of Object.entries(merged)) {
          seqRef.current[qid] = Math.max(seqRef.current[qid] ?? 0, entry.clientSeq ?? 0);
        }

        setSessionInfo(data.session);
        setQuestions(data.questions);
        setAnswers(merged);
        if (data.questions.length > 0) {
          setVisitedIds(new Set([data.questions[0].questionId]));
        }

        const expiresMs = new Date(data.session.expiresAt).getTime();
        setRemainingSeconds(Math.max(0, Math.floor((expiresMs - serverNowMs) / 1000)));
        setLoading(false);

        sendEvent("PAGE_RELOAD");
        if (Object.keys(pendingQueueRef.current).length > 0) {
          flushPending();
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Lỗi tải phòng thi.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [flushPending, router, sendEvent, sessionId]);

  const submitExam = useCallback(
    async (trigger: "MANUAL" | "AUTO") => {
      if (submitLockRef.current) return;
      submitLockRef.current = true;
      setSubmitting(true);

      try {
        await flushPending();
        const res = await fetch(`/api/sessions/${sessionId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trigger,
            idempotencyKey: idempotencyKeyRef.current,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          submitLockRef.current = false;
          setSubmitting(false);
          toast.error("Nộp bài thất bại", data.error || "Vui lòng thử lại.");
          return;
        }
        try {
          localStorage.removeItem(`examhub_draft_${sessionId}`);
        } catch {
          // ignore
        }
        toast.success(trigger === "AUTO" ? "Đã hết giờ — Hệ thống tự động nộp bài" : "Đã nộp bài thành công");
        router.replace(`/exam/${sessionId}/result`);
      } catch {
        submitLockRef.current = false;
        setSubmitting(false);
        toast.error("Lỗi kết nối khi nộp bài", "Kiểm tra lại mạng và nhấn Nộp bài lại.");
      }
    },
    [flushPending, router, sessionId, toast]
  );

  // Server-authoritative countdown timer
  useEffect(() => {
    if (!sessionInfo || sessionInfo.status !== "IN_PROGRESS") return;
    const expiresMs = new Date(sessionInfo.expiresAt).getTime();

    const interval = setInterval(() => {
      const syncedNow = Date.now() + serverOffsetRef.current;
      const secs = Math.max(0, Math.ceil((expiresMs - syncedNow) / 1000));
      setRemainingSeconds(secs);

      if (secs <= 600 && secs > 300 && !warnedRef.current.m10) {
        warnedRef.current.m10 = true;
        toast.warning("Còn 10 phút làm bài", "Hãy kiểm tra lại các câu đã đánh dấu.");
      } else if (secs <= 300 && secs > 60 && !warnedRef.current.m5) {
        warnedRef.current.m5 = true;
        toast.warning("Còn 5 phút làm bài", "Vui lòng rà soát đáp án trước khi hết giờ.");
      } else if (secs <= 60 && secs > 0 && !warnedRef.current.m1) {
        warnedRef.current.m1 = true;
        toast.error("Chỉ còn 1 phút!", "Hệ thống sẽ tự động nộp bài khi đồng hồ về 00:00.");
      }

      if (secs <= 0 && !submitLockRef.current) {
        clearInterval(interval);
        submitExam("AUTO");
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionInfo, submitExam, toast]);

  // Network & Visibility monitoring + Heartbeat
  useEffect(() => {
    if (!sessionInfo || sessionInfo.status !== "IN_PROGRESS") return;

    const handleOnline = () => {
      setIsOnline(true);
      sendEvent("ONLINE");
      flushPending();
      toast.info("Đã khôi phục kết nối mạng", "Đang đồng bộ câu trả lời...");
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSaveState("OFFLINE");
      sendEvent("OFFLINE");
      toast.warning("Mất kết nối mạng", "Đáp án tiếp tục được lưu tạm trên trình duyệt.");
    };
    const handleVisibility = () => {
      if (document.hidden) sendEvent("TAB_BLUR");
      else sendEvent("TAB_FOCUS");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);

    const hb = setInterval(() => {
      if (navigator.onLine) sendEvent("HEARTBEAT");
    }, 30000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
      clearInterval(hb);
    };
  }, [flushPending, sendEvent, sessionInfo, toast]);

  const updateAnswer = useCallback(
    (questionId: string, answerData: AnswerData | null, immediate = true) => {
      const nextSeq = (seqRef.current[questionId] ?? 0) + 1;
      seqRef.current[questionId] = nextSeq;
      const existingMarked = answersRef.current[questionId]?.isMarked ?? false;

      const entry: AnswerEntry = {
        answerData,
        isMarked: existingMarked,
        clientSeq: nextSeq,
        savedAt: new Date().toISOString(),
      };

      setAnswers((prev) => {
        const next = { ...prev, [questionId]: entry };
        persistToLocalBackup(next);
        return next;
      });
      pendingQueueRef.current[questionId] = entry;

      if (debounceTimersRef.current[questionId]) {
        clearTimeout(debounceTimersRef.current[questionId]);
      }

      if (immediate) {
        pushAnswerToServer(questionId, entry);
      } else {
        setSaveState("SAVING");
        debounceTimersRef.current[questionId] = setTimeout(() => {
          delete debounceTimersRef.current[questionId];
          pushAnswerToServer(questionId, entry);
        }, 450);
      }
    },
    [persistToLocalBackup, pushAnswerToServer]
  );

  const toggleMark = useCallback(
    (questionId: string) => {
      const nextSeq = (seqRef.current[questionId] ?? 0) + 1;
      seqRef.current[questionId] = nextSeq;
      const existing = answersRef.current[questionId];

      const entry: AnswerEntry = {
        answerData: existing?.answerData ?? null,
        isMarked: !(existing?.isMarked ?? false),
        clientSeq: nextSeq,
        savedAt: new Date().toISOString(),
      };

      setAnswers((prev) => {
        const next = { ...prev, [questionId]: entry };
        persistToLocalBackup(next);
        return next;
      });
      pendingQueueRef.current[questionId] = entry;
      pushAnswerToServer(questionId, entry);
    },
    [persistToLocalBackup, pushAnswerToServer]
  );

  const goToQuestion = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= questions.length) return;
      setCurrentIndex(idx);
      const qid = questions[idx].questionId;
      setVisitedIds((prev) => {
        if (prev.has(qid)) return prev;
        const next = new Set(prev);
        next.add(qid);
        return next;
      });
    },
    [questions]
  );

  const summary = useMemo(() => {
    let answeredCount = 0;
    let markedCount = 0;
    for (const q of questions) {
      const entry = answers[q.questionId];
      if (isQuestionAnswered(q, entry)) answeredCount++;
      if (entry?.isMarked) markedCount++;
    }
    return {
      totalCount: questions.length,
      answeredCount,
      unansweredCount: Math.max(0, questions.length - answeredCount),
      markedCount,
    };
  }, [answers, questions]);

  return {
    loading,
    loadError,
    sessionInfo,
    questions,
    answers,
    visitedIds,
    currentIndex,
    currentQuestion: questions[currentIndex] ?? null,
    remainingSeconds,
    saveState,
    isOnline,
    submitting,
    summary,
    goToQuestion,
    updateAnswer,
    toggleMark,
    flushPending,
    submitExam,
  };
}

"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudOff,
  Grid,
  Loader2,
  Send,
  Wifi,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { RichContent } from "@/components/shared/RichContent";
import { QuestionInput } from "@/components/exam/QuestionInput";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Modal";
import { Badge, Card, Skeleton } from "@/components/ui/Surface";
import { isQuestionAnswered, useExamRoom } from "@/hooks/useExamRoom";
import { QUESTION_TYPE_LABELS } from "@/lib/types";
import { cn, formatDuration } from "@/lib/utils";

export default function ExamRoomPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  const settings = useSiteSettings();
  const [studentName, setStudentName] = useState("Thí sinh");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.fullName) setStudentName(d.user.fullName);
      });
  }, []);

  const {
    loading,
    loadError,
    sessionInfo,
    questions,
    answers,
    visitedIds,
    currentIndex,
    currentQuestion,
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
  } = useExamRoom(sessionId);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9FAFC] p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          <Skeleton className="h-16 w-full" />
          <div className="grid gap-6 lg:grid-cols-12">
            <Skeleton className="h-96 lg:col-span-8" />
            <Skeleton className="h-72 lg:col-span-4" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !sessionInfo || !currentQuestion) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F9FAFC] p-4">
        <Card className="max-w-md p-6 text-center space-y-4">
          <AlertCircle className="mx-auto h-10 w-10 text-[#9E2F5A]" />
          <h1 className="text-lg font-bold text-[#303247]">Không thể truy cập phòng thi</h1>
          <p className="text-sm text-[#55576A]">{loadError || "Phiên thi không khả dụng."}</p>
          <Link href="/" className="inline-block">
            <Button>Quay về trang chủ</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const timerUrgent = remainingSeconds <= 60;
  const timerWarning = remainingSeconds <= 300 && !timerUrgent;
  const currentEntry = answers[currentQuestion.questionId];
  const isMarked = Boolean(currentEntry?.isMarked);

  const navigatorGrid = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[#303247]">
          Bảng câu hỏi ({summary.answeredCount}/{summary.totalCount})
        </h2>
        <span className="text-xs font-medium text-[#6E7085]">Nhấn để chuyển nhanh</span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, idx) => {
          const entry = answers[q.questionId];
          const answered = isQuestionAnswered(q, entry);
          const marked = Boolean(entry?.isMarked);
          const visited = visitedIds.has(q.questionId);
          const isCurrent = idx === currentIndex;

          return (
            <button
              key={q.questionId}
              type="button"
              onClick={() => {
                goToQuestion(idx);
                setMobileNavOpen(false);
              }}
              className={cn(
                "relative flex h-10 items-center justify-center rounded-xl border text-xs font-bold tabular-nums transition-colors cursor-pointer",
                isCurrent
                  ? "border-[var(--brand-primary)] bg-[#E9E2FF] text-[#303247] ring-2 ring-[#8175D8]/25"
                  : marked
                    ? "border-[#FBD1BE] bg-[#FFE5D9] text-[#9A4624] hover:bg-[#FFD8C6]"
                    : answered
                      ? "border-[#BEEBD4] bg-[#DDF5E9] text-[#1F6E4C] hover:bg-[#CEF0DF]"
                      : visited
                        ? "border-[#DCD5EA] bg-[#ECEAF4] text-[#55576A] hover:bg-[#E2DFEE]"
                        : "border-[#E6E4EE] bg-[#F4F4F8] text-[#55576A] hover:bg-[#ECEAF4]"
              )}
              aria-label={`Câu ${idx + 1}`}
            >
              {idx + 1}
              {marked ? (
                <span
                  className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#E78A61] ring-2 ring-white"
                  title="Đã đánh dấu xem lại"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-[#ECE8F2] pt-3 text-[11px] font-medium text-[#55576A]">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-[var(--brand-primary)] bg-[#E9E2FF]" /> Đang chọn
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-[#BEEBD4] bg-[#DDF5E9]" /> Đã trả lời
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-[#E6E4EE] bg-[#F4F4F8]" /> Chưa trả lời
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-[#FBD1BE] bg-[#FFE5D9]" /> Đánh dấu
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F9FAFC]">
      {/* Calm Focused Header */}
      <header className="sticky top-0 z-40 border-b border-[#ECE8F2] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo brandName={settings.brandName} logoUrl={settings.logoUrl} compact />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-[#303247]">
                {sessionInfo.examTitle}
              </h1>
              <p className="truncate text-xs text-[#6E7085] tabular-nums">
                {sessionInfo.subjectName} · Thí sinh: {studentName} · Lượt làm:{" "}
                <span className="font-semibold text-[#5346A8]">
                  #{sessionInfo.attemptNumber}
                  {sessionInfo.attemptLimit ? `/${sessionInfo.attemptLimit}` : ""}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Save & Network Indicator */}
            <button
              type="button"
              onClick={() => flushPending()}
              className={cn(
                "hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer",
                !isOnline || saveState === "OFFLINE" || saveState === "ERROR"
                  ? "border-[#F6E0A2] bg-[#FFF1C9] text-[#83580D]"
                  : saveState === "SAVING"
                    ? "border-[#DDD4FB] bg-[#F7F7FC] text-[#55576A]"
                    : "border-[#BEEBD4] bg-[#DDF5E9] text-[#1F6E4C]"
              )}
              title="Nhấn để đồng bộ ngay"
            >
              {!isOnline || saveState === "OFFLINE" ? (
                <>
                  <CloudOff className="h-3.5 w-3.5" /> Mất mạng — Đã lưu tạm
                </>
              ) : saveState === "ERROR" ? (
                <>
                  <AlertCircle className="h-3.5 w-3.5" /> Lưu lỗi — Nhấn thử lại
                </>
              ) : saveState === "SAVING" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang lưu...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Đã lưu
                </>
              )}
            </button>

            {/* Server-Authoritative Countdown */}
            <div
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3.5 py-1.5 font-mono-code text-base sm:text-lg font-bold tabular-nums",
                timerUrgent
                  ? "border-[#E97880] bg-[#E97880] text-white"
                  : timerWarning
                    ? "border-[#F6E0A2] bg-[#FFF1C9] text-[#83580D]"
                    : "border-[#303247] bg-[#303247] text-white"
              )}
              aria-label="Thời gian làm bài còn lại"
            >
              <Clock className="h-4 w-4 shrink-0" />
              <span>{formatDuration(remainingSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-xl border border-[#ECE8F2] bg-white p-2 text-[#303247] hover:bg-[#F7F7FC] cursor-pointer"
              aria-label="Mở danh sách câu hỏi"
            >
              <Grid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Transparent Event Notice */}
      <div className="border-b border-[#ECE8F2] bg-[#F7F7FC] px-4 py-1.5 text-center text-[11px] font-medium text-[#55576A]">
        <span className="inline-flex items-center gap-1.5">
          <Wifi className="h-3.5 w-3.5 text-[#6E7085]" />
          Hệ thống chỉ ghi nhận trạng thái kết nối, tải lại trang và chuyển tab để hỗ trợ khôi phục bài thi (không thu thập camera/micro).
        </span>
      </div>

      {/* Exam Body */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        <section className="lg:col-span-8 flex flex-col gap-5">
          <Card className="p-5 sm:p-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECE8F2] pb-4">
              <div className="flex items-center gap-2.5">
                <span className="rounded-xl bg-[#303247] px-3 py-1 text-sm font-bold text-white tabular-nums">
                  Câu {currentIndex + 1} / {questions.length}
                </span>
                <Badge tone="neutral">{QUESTION_TYPE_LABELS[currentQuestion.questionType]}</Badge>
                {currentQuestion.points !== undefined ? (
                  <Badge tone="lavender">{currentQuestion.points} điểm</Badge>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => toggleMark(currentQuestion.questionId)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  isMarked
                    ? "border-[#FBD1BE] bg-[#FFE5D9] text-[#9A4624]"
                    : "border-[#ECE8F2] bg-white text-[#55576A] hover:bg-[#F7F7FC]"
                )}
              >
                <Bookmark className={cn("h-3.5 w-3.5", isMarked ? "fill-[#E78A61] text-[#9A4624]" : "")} />
                {isMarked ? "Đã đánh dấu xem lại" : "Đánh dấu xem lại"}
              </button>
            </div>

            <div className="text-base sm:text-lg text-[#303247] leading-relaxed">
              <RichContent
                content={currentQuestion.content}
                media={currentQuestion.media}
                codeSnippet={currentQuestion.codeSnippet}
              />
            </div>

            <div className="pt-2">
              <QuestionInput
                question={currentQuestion}
                value={currentEntry?.answerData ?? null}
                onChange={(ans, immediate) =>
                  updateAnswer(currentQuestion.questionId, ans, immediate)
                }
              />
            </div>
          </Card>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ECE8F2] bg-white p-3.5 shadow-[var(--shadow-soft-xs)]">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                disabled={currentIndex === 0}
                onClick={() => goToQuestion(currentIndex - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                Câu trước
              </Button>
              <Button
                variant="outline"
                disabled={currentIndex >= questions.length - 1}
                onClick={() => goToQuestion(currentIndex + 1)}
              >
                Câu tiếp theo
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <Button onClick={() => setConfirmOpen(true)} loading={submitting}>
              <Send className="h-4 w-4" />
              Nộp bài thi
            </Button>
          </div>
        </section>

        {/* Desktop Question Navigator */}
        <aside className="hidden lg:block lg:col-span-4">
          <div className="sticky top-24 space-y-4">
            <Card className="p-5">{navigatorGrid}</Card>
            <Card className="p-4 text-xs text-[#55576A] space-y-2">
              <div className="flex justify-between">
                <span>Đã trả lời:</span>
                <strong className="text-[#1F6E4C] tabular-nums">{summary.answeredCount} câu</strong>
              </div>
              <div className="flex justify-between">
                <span>Chưa trả lời:</span>
                <strong className="text-[#303247] tabular-nums">{summary.unansweredCount} câu</strong>
              </div>
              <div className="flex justify-between">
                <span>Đánh dấu xem lại:</span>
                <strong className="text-[#9A4624] tabular-nums">{summary.markedCount} câu</strong>
              </div>
            </Card>
          </div>
        </aside>
      </main>

      {/* Mobile Question Navigator Drawer */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end bg-[#303247]/35 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t border-[#ECE8F2] bg-white p-5 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-[#303247]">Điều hướng câu hỏi</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1 text-[#55576A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navigatorGrid}
          </div>
        </div>
      ) : null}

      {/* Submit Confirmation Modal */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={async () => {
          setConfirmOpen(false);
          await submitExam("MANUAL");
        }}
        title="Bạn có chắc chắn muốn nộp bài thi?"
        description={`Đã trả lời: ${summary.answeredCount}/${summary.totalCount} câu • Chưa trả lời: ${summary.unansweredCount} câu • Đánh dấu xem lại: ${summary.markedCount} câu • Thời gian còn lại: ${formatDuration(remainingSeconds)}. Sau khi nộp bạn không thể chỉnh sửa đáp án.`}
        confirmLabel="Xác nhận nộp bài"
        cancelLabel="Quay lại làm tiếp"
        variant="primary"
        loading={submitting}
      />
    </div>
  );
}

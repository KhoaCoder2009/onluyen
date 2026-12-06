"use client";

import React, { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Calendar,
  CheckSquare,
  Clock,
  HelpCircle,
  Play,
  ShieldAlert,
  Ticket,
  Trash2,
} from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { SubjectEmblem } from "@/components/shared/SubjectArtwork";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";
import { ConfirmDialog } from "@/components/ui/Modal";
import { Badge, Card, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { getSubjectMeta } from "@/lib/subjects-meta";
import type { AuthUser } from "@/lib/types";
import { formatDateTimeVi } from "@/lib/utils";

interface ExamDetailPayload {
  exam: {
    id: string;
    title: string;
    subjectName: string;
    subjectSlug: string;
    grade: string;
    examType: string;
    description: string;
    rules: string;
    durationMinutes: number;
    totalPoints: number;
    attemptLimit: number;
    resultPolicy: string;
    answerReviewPolicy: string;
    lateJoinPolicy: string;
    accessMode: string;
    examStartAt: string | null;
    examEndAt: string | null;
    questionCount: number;
  };
  eligibility: {
    eligible: boolean;
    effectiveStatus: string;
    activeSessionId: string | null;
    attemptsUsed: number;
    attemptsRemaining: number;
    reason: string | null;
    requiresAccessCode: boolean;
  };
  myAttempts?: {
    sessionId: string;
    attemptNumber: number;
    status: string;
    startedAt: string;
    submittedAt: string | null;
    totalScore: number | null;
    maxScore: number | null;
    gradingStatus: string | null;
    canViewResult: boolean;
  }[];
}

const REVIEW_POLICY_LABELS: Record<string, string> = {
  NONE: "Không cho phép xem lại bài làm sau khi nộp.",
  SELECTED_ONLY: "Chỉ xem lại câu hỏi và đáp án bạn đã chọn.",
  WITH_CORRECT_ANSWER: "Xem lại bài làm kèm đáp án chuẩn sau khi công bố điểm.",
  WITH_EXPLANATION: "Xem lại đầy đủ đáp án chuẩn và lời giải chi tiết.",
};

function ExamDetailContent({ examId }: { examId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<ExamDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [acknowledged, setAcknowledged] = useState(false);
  const [accessCode, setAccessCode] = useState(searchParams.get("code") || "");
  const [starting, setStarting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ sessionId: string; attemptNumber: number } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDetail = async () => {
    const [me, detail] = await Promise.all([
      fetch("/api/auth/me").then((r) => (r.ok ? r.json() : { user: null })),
      fetch(`/api/exams/${examId}?fresh=1`).then((r) => r.json()),
    ]);
    setUser(me.user ?? null);
    if (detail.exam) setData(detail);
  };

  useEffect(() => {
    loadDetail().finally(() => setLoading(false));
  }, [examId]);

  const handleDeleteAttempt = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/sessions/${deleteTarget.sessionId}`, { method: "DELETE" });
      if (res.ok) {
        toast.success(`Đã xóa lượt làm #${deleteTarget.attemptNumber} và hoàn lại 1 lượt thi.`);
        setDeleteTarget(null);
        await loadDetail();
      } else {
        const out = await res.json().catch(() => ({}));
        toast.error("Không thể xóa bài làm", out.error);
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleStart = async () => {
    if (!acknowledged && !data?.eligibility.activeSessionId) {
      toast.warning("Vui lòng đánh dấu xác nhận đã đọc quy định kỳ thi.");
      return;
    }
    setStarting(true);
    try {
      if (data?.eligibility.activeSessionId) {
        router.push(`/exam/${data.eligibility.activeSessionId}`);
        return;
      }

      const res = await fetch(`/api/exams/${examId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acknowledgedRules: true,
          accessCode: accessCode || null,
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        toast.error("Không thể vào phòng thi", out.error);
        return;
      }
      router.push(`/exam/${out.sessionId}`);
    } finally {
      setStarting(false);
    }
  };

  const subjectPalette = data
    ? getSubjectMeta(data.exam.subjectSlug, data.exam.subjectName).palette
    : null;

  return (
    <StudentShell
      user={user}
      pageTitle={data ? data.exam.title : "Thông tin đề thi"}
    >
      <div className="mx-auto max-w-3xl">
        {loading ? (
          <Skeleton className="h-[460px] w-full rounded-2xl" />
        ) : !data ? (
          <Card className="p-8 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFE1EC] text-[#9E2F5A]">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-base font-bold text-[#303247]">
              Không tìm thấy thông tin đề thi
            </p>
            <p className="text-sm text-[#55576A]">
              Đề thi có thể đã bị gỡ hoặc chưa được kích hoạt công khai.
            </p>
            <Link href="/subjects" className="inline-block pt-1">
              <Button variant="outline">Quay lại danh sách môn</Button>
            </Link>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            {/* Soft Pastel Top Header Strip */}
            <div
              className="border-b px-6 py-6 sm:px-8"
              style={{
                backgroundColor: subjectPalette?.softBg || "#F5F2FF",
                borderColor: subjectPalette?.border || "#DDD4FB",
              }}
            >
              <Link
                href={`/subjects/${data.exam.subjectSlug}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#55576A] border border-[#ECE8F2] hover:text-[#303247]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay lại môn {data.exam.subjectName}
              </Link>

              <div className="mt-4 flex items-start gap-4">
                <SubjectEmblem
                  slug={data.exam.subjectSlug}
                  icon="book"
                  name={data.exam.subjectName}
                  size="lg"
                />
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                      style={{
                        backgroundColor: subjectPalette?.bg || "#E9E2FF",
                        borderColor: subjectPalette?.border || "#DDD4FB",
                        color: subjectPalette?.ink || "#5346A8",
                      }}
                    >
                      {data.exam.subjectName}
                    </span>
                    <Badge tone="neutral">Khối {data.exam.grade}</Badge>
                    {data.exam.examType ? (
                      <Badge tone="neutral">{data.exam.examType}</Badge>
                    ) : null}
                  </div>
                  <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#303247]">
                    {data.exam.title}
                  </h1>
                  {data.exam.description ? (
                    <p className="text-sm text-[#55576A] leading-relaxed">
                      {data.exam.description}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {/* 4 Pastel Spec Cells */}
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#C5E0FA] bg-[#DDEEFF]/65 p-3.5">
                  <p className="text-xs font-semibold text-[#1F5B94] flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5" /> Số câu hỏi
                  </p>
                  <p className="mt-1.5 text-lg font-bold text-[#303247] tabular-nums">
                    {data.exam.questionCount} câu
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DDD4FB] bg-[#E9E2FF]/65 p-3.5">
                  <p className="text-xs font-semibold text-[#5346A8] flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Thời gian
                  </p>
                  <p className="mt-1.5 text-lg font-bold text-[#303247] tabular-nums">
                    {data.exam.durationMinutes} phút
                  </p>
                </div>

                <div className="rounded-2xl border border-[#BEEBD4] bg-[#DDF5E9]/65 p-3.5">
                  <p className="text-xs font-semibold text-[#1F6E4C] flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5" /> Tổng điểm
                  </p>
                  <p className="mt-1.5 text-lg font-bold text-[#303247] tabular-nums">
                    {data.exam.totalPoints} điểm
                  </p>
                </div>

                <div className="rounded-2xl border border-[#FBD1BE] bg-[#FFE5D9]/65 p-3.5">
                  <p className="text-xs font-semibold text-[#9A4624] flex items-center gap-1.5">
                    <Ticket className="h-3.5 w-3.5" /> Lượt làm bài
                  </p>
                  <p className="mt-1.5 text-lg font-bold text-[#303247] tabular-nums">
                    {data.eligibility.attemptsUsed} / {data.exam.attemptLimit}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#9A4624]">
                    {data.eligibility.attemptsRemaining > 0
                      ? `Còn ${data.eligibility.attemptsRemaining} lượt`
                      : "Đã hết lượt làm"}
                  </p>
                </div>
              </div>

              {/* Rules & Schedule Box */}
              <div className="space-y-3 rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC] p-5 text-sm">
                <div className="flex items-start gap-2.5 text-[#55576A]">
                  <Calendar className="h-4 w-4 shrink-0 mt-0.5 text-[#8175D8]" />
                  <div className="space-y-1">
                    <p>
                      <strong className="text-[#303247]">Thời gian mở đề:</strong>{" "}
                      {formatDateTimeVi(data.exam.examStartAt)}
                    </p>
                    <p>
                      <strong className="text-[#303247]">Hạn chót đóng kỳ thi:</strong>{" "}
                      {formatDateTimeVi(data.exam.examEndAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 text-[#55576A]">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#8175D8]" />
                  <div className="space-y-1">
                    <p>
                      <strong className="text-[#303247]">Quy định phòng thi:</strong>{" "}
                      {data.exam.rules ||
                        "Làm bài nghiêm túc, hệ thống tự động tính giờ và lưu đáp án phía máy chủ."}
                    </p>
                    <p>
                      <strong className="text-[#303247]">Chính sách xem lại đáp án:</strong>{" "}
                      {REVIEW_POLICY_LABELS[data.exam.answerReviewPolicy] ||
                        data.exam.answerReviewPolicy}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action & Eligibility Box */}
              {!user ? (
                <div className="rounded-2xl border border-[#F6E0A2] bg-[#FFF1C9] p-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-medium text-[#83580D]">
                    Vui lòng đăng nhập bằng tài khoản học sinh để bắt đầu làm bài thi.
                  </p>
                  <Link href="/login">
                    <Button size="sm">Đăng nhập ngay</Button>
                  </Link>
                </div>
              ) : data.eligibility.activeSessionId ? (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-[#BEEBD4] bg-[#DDF5E9] p-4 text-sm font-medium text-[#1F6E4C]">
                    Bạn đang có một phiên làm bài chưa nộp cho đề thi này. Nhấn nút bên dưới để tiếp tục ngay.
                  </div>
                  <Button size="lg" className="w-full" onClick={handleStart} loading={starting}>
                    <Play className="h-4 w-4" /> Tiếp tục làm bài thi
                  </Button>
                </div>
              ) : data.eligibility.requiresAccessCode || data.eligibility.eligible ? (
                <div className="space-y-4">
                  {data.exam.accessMode === "ACCESS_CODE" ? (
                    <Input
                      label="Mã dự thi"
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      placeholder="Nhập mã dự thi được cấp (VD: EXAM2026)"
                      required
                    />
                  ) : null}

                  <label className="flex items-start gap-3 rounded-2xl border border-[#ECE8F2] bg-[#FFF9F5] p-4 text-sm text-[#303247] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acknowledged}
                      onChange={(e) => setAcknowledged(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[var(--brand-primary)]"
                    />
                    <span>
                      Tôi đã đọc kỹ thông tin đề thi, thời gian làm bài và cam kết tuân thủ quy định kỳ thi.
                    </span>
                  </label>

                  <Button
                    size="lg"
                    className="w-full"
                    disabled={!acknowledged}
                    onClick={handleStart}
                    loading={starting}
                  >
                    <CheckSquare className="h-4 w-4" />
                    Bắt đầu làm bài (Lượt {data.eligibility.attemptsUsed + 1}/{data.exam.attemptLimit})
                  </Button>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#F8C6D8] bg-[#FFE1EC] p-4 text-sm font-medium text-[#9E2F5A]">
                  {data.eligibility.reason || "Bạn không đủ điều kiện tham gia kỳ thi này."}
                </div>
              )}

              {user && data.myAttempts && data.myAttempts.length > 0 ? (
                <div className="space-y-3 border-t border-[#ECE8F2] pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#303247]">
                      Các lượt làm của bạn ở đề này ({data.myAttempts.length}/{data.exam.attemptLimit} lượt)
                    </h2>
                    <span className="text-xs font-semibold text-[#5346A8] tabular-nums">
                      Còn lại: {data.eligibility.attemptsRemaining} lượt
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {data.myAttempts.map((att) => (
                      <div
                        key={att.sessionId}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC] px-4 py-3 text-sm"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#303247] tabular-nums">
                              Lượt #{att.attemptNumber}
                            </span>
                            <Badge tone={att.status === "IN_PROGRESS" ? "sky" : "mint"}>
                              {att.status === "IN_PROGRESS" ? "Đang làm bài" : "Đã nộp bài"}
                            </Badge>
                            {att.canViewResult && att.totalScore !== null ? (
                              <span className="rounded-full bg-[#E9E2FF] px-2.5 py-0.5 text-xs font-bold text-[#5346A8] tabular-nums">
                                {att.totalScore.toFixed(2)}/{att.maxScore} điểm
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-[#6E7085]">
                            {att.submittedAt
                              ? `Nộp lúc ${formatDateTimeVi(att.submittedAt)}`
                              : `Bắt đầu lúc ${formatDateTimeVi(att.startedAt)}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {att.status === "IN_PROGRESS" ? (
                            <Link href={`/exam/${att.sessionId}`}>
                              <Button size="sm">Vào tiếp</Button>
                            </Link>
                          ) : (
                            <Link href={`/exam/${att.sessionId}/result`}>
                              <Button variant="outline" size="sm">
                                Xem kết quả
                              </Button>
                            </Link>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-[#9E2F5A] hover:bg-[#FFE1EC] hover:text-[#9E2F5A]"
                            onClick={() =>
                              setDeleteTarget({
                                sessionId: att.sessionId,
                                attemptNumber: att.attemptNumber,
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa lượt
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteAttempt}
        loading={deleting}
        title="Xóa lượt làm bài này?"
        description={`Bạn muốn xóa bài làm Lượt #${deleteTarget?.attemptNumber}? Toàn bộ đáp án và điểm của lượt này sẽ bị xóa và bạn được hoàn lại 1 lượt thi cho đề này.`}
        confirmLabel="Xóa lượt làm"
      />
    </StudentShell>
  );
}

export default function ExamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF9F5]" />}>
      <ExamDetailContent examId={id} />
    </Suspense>
  );
}

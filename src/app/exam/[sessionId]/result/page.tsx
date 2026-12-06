"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Filter,
  Lock,
  MinusCircle,
  Trash2,
  XCircle,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { RichContent } from "@/components/shared/RichContent";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Modal";
import { Badge, Card, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { QUESTION_TYPE_LABELS, type CorrectAnswer, type QuestionType } from "@/lib/types";
import { formatDateTimeVi, formatDuration } from "@/lib/utils";

interface ResultPayload {
  meta: {
    sessionId: string;
    examId: string;
    examTitle: string;
    subjectName: string;
    studentName: string;
    studentCode: string | null;
    startedAt: string;
    submittedAt: string | null;
    durationSeconds: number;
    totalQuestions: number;
  };
  access: {
    canViewScore: boolean;
    blockedReason: string | null;
    canReviewQuestions: boolean;
    canSeeCorrectAnswer: boolean;
    canSeeExplanation: boolean;
  };
  score: {
    automaticScore: number;
    manualScore: number;
    totalScore: number;
    maxScore: number;
    correctCount: number;
    incorrectCount: number;
    partialCount: number;
    unansweredCount: number;
    essayCount: number;
    gradingStatus: string;
  } | null;
  reviewItems: {
    questionId: string;
    orderIndex: number;
    questionType: QuestionType;
    content: string;
    media: { url: string; caption?: string }[];
    codeSnippet: { language: string; code: string } | null;
    options: unknown;
    maxScore: number;
    earnedScore: number | null;
    outcome: string | null;
    studentAnswer: unknown;
    correctAnswer?: CorrectAnswer;
    explanation?: string | null;
    manualFeedback?: string | null;
  }[];
}

function formatAnswerLabel(
  item: ResultPayload["reviewItems"][number],
  raw: unknown,
  isStudent: boolean
): string {
  if (raw === null || raw === undefined) return "(Bỏ trống)";

  if (item.questionType === "SINGLE_CHOICE") {
    let id = "";
    if (typeof raw === "string") id = raw;
    else if (typeof raw === "object" && raw !== null) {
      const obj = raw as Record<string, unknown>;
      id = String(obj.selectedOptionId ?? obj.optionId ?? "");
    }
    if (!id) return "(Bỏ trống)";
    const opts = Array.isArray(item.options)
      ? (item.options as { id?: string; label?: string; text?: string }[])
      : [];
    const matched = opts.find((o) => String(o.id ?? "").toLowerCase() === id.toLowerCase());
    const letter = matched?.label || id.toUpperCase();
    return matched?.text ? `${letter}. ${matched.text}` : letter;
  }

  if (item.questionType === "TRUE_FALSE") {
    const map = isStudent
      ? ((raw as { statements?: Record<string, boolean | null> })?.statements ?? {})
      : (raw as Record<string, boolean>);
    const keys = Object.keys(map).sort();
    if (keys.length === 0) return "(Bỏ trống)";
    return keys
      .map((k) => {
        const v = map[k];
        return `${k}) ${v === true ? "Đúng" : v === false ? "Sai" : "—"}`;
      })
      .join(" | ");
  }

  if (item.questionType === "SHORT_ANSWER" || item.questionType === "ESSAY") {
    if (isStudent) {
      const txt = (raw as { text?: string })?.text?.trim();
      return txt || "(Bỏ trống)";
    }
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) return raw.join(" hoặc ");
    if (typeof raw === "object" && raw !== null) {
      const obj = raw as Record<string, unknown>;
      const list = obj.accepted ?? obj.acceptedAnswers;
      if (Array.isArray(list)) return list.join(" hoặc ");
    }
  }

  return typeof raw === "string" ? raw : JSON.stringify(raw);
}

export default function ExamResultPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  const router = useRouter();
  const toast = useToast();
  const settings = useSiteSettings();
  const [data, setData] = useState<ResultPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [outcomeFilter, setOutcomeFilter] = useState<"ALL" | "WRONG" | "CORRECT" | "UNANSWERED">("ALL");
  const [showExplanations, setShowExplanations] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteResult = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Đã xóa bài làm và hoàn lại 1 lượt thi");
        router.push(data?.meta.examId ? `/exams/${data.meta.examId}` : "/history");
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error("Xóa bài làm thất bại", d.error);
      }
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    fetch(`/api/sessions/${sessionId}/result`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Không thể tải kết quả.");
        return d as ResultPayload;
      })
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Lỗi"))
      .finally(() => setLoading(false));
  }, [sessionId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFF9F5] p-6">
        <div className="mx-auto max-w-5xl space-y-6">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF9F5] p-4">
        <Card className="max-w-md p-6 text-center space-y-4">
          <AlertCircle className="mx-auto h-10 w-10 text-[#9E2F5A]" />
          <h1 className="text-lg font-bold text-[#303247]">Không thể hiển thị kết quả</h1>
          <p className="text-sm text-[#55576A]">{error}</p>
          <Link href="/" className="inline-block">
            <Button>Quay về trang chủ</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const { meta, access, score, reviewItems } = data;
  const chartData = score
    ? [
        { name: "Đúng", count: score.correctCount, color: "#56B98C" },
        { name: "Một phần", count: score.partialCount, color: "#E7AE52" },
        { name: "Sai", count: score.incorrectCount, color: "#E97880" },
        { name: "Bỏ trống", count: score.unansweredCount, color: "#B8B9C9" },
      ]
    : [];

  return (
    <div className="min-h-screen bg-[#FFF9F5] pb-16">
      <header className="sticky top-0 z-30 border-b border-[#ECE8F2] bg-[#FFF9F5]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <BrandLogo brandName={settings.brandName} logoUrl={settings.logoUrl} />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="text-[#9E2F5A] border-[#F8C6D8] hover:bg-[#FFE1EC]"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" /> Xóa bài làm
            </Button>
            <Link href="/history">
              <Button variant="outline" size="sm">
                Lịch sử thi
              </Button>
            </Link>
            <Link href="/">
              <Button size="sm">
                <ArrowLeft className="h-4 w-4" /> Trang chủ
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6 animate-page-fade">
        <Card className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2.5">
              <Badge tone="lavender">{meta.subjectName}</Badge>
              <h1 className="text-2xl font-bold text-[#303247]">{meta.examTitle}</h1>
              <p className="text-sm text-[#55576A]">
                Thí sinh: <strong className="text-[#303247]">{meta.studentName}</strong>{" "}
                {meta.studentCode ? `(${meta.studentCode})` : ""}
              </p>
              <div className="flex flex-wrap gap-4 text-xs font-medium text-[#6E7085] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" /> Thời gian hoàn thành: {formatDuration(meta.durationSeconds)}
                </span>
                <span>Nộp lúc: {formatDateTimeVi(meta.submittedAt)}</span>
              </div>
            </div>

            {access.canViewScore && score ? (
              <div className="rounded-2xl border border-[#DDD4FB] bg-[#F5F2FF] px-7 py-5 text-center shrink-0">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5346A8]">
                  ĐIỂM SỐ ĐẠT ĐƯỢC
                </p>
                <p className="mt-1 text-3xl sm:text-4xl font-bold text-[#5346A8] tabular-nums">
                  {score.totalScore.toFixed(2)}{" "}
                  <span className="text-xl text-[#9293A5]">/ {score.maxScore}</span>
                </p>
                <div className="mt-2.5">
                  <Badge tone={score.gradingStatus === "PENDING_MANUAL" ? "butter" : "mint"}>
                    {score.gradingStatus === "PENDING_MANUAL"
                      ? "Đang chờ chấm tự luận"
                      : score.gradingStatus === "GRADED"
                        ? "Đã chấm đầy đủ"
                        : "Đã chấm tự động"}
                  </Badge>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#F6E0A2] bg-[#FFF1C9] px-5 py-4 text-sm text-[#83580D] max-w-sm">
                <div className="flex items-center gap-2 font-bold">
                  <Lock className="h-4 w-4" /> Điểm số đang được ẩn
                </div>
                <p className="mt-1 text-xs">{access.blockedReason}</p>
              </div>
            )}
          </div>

          {access.canViewScore && score ? (
            <div className="mt-8 grid gap-6 border-t border-[#ECE8F2] pt-6 md:grid-cols-2 md:items-center">
              <div className="grid grid-cols-2 gap-3.5 text-sm">
                <div className="rounded-2xl border border-[#C5E0FA] bg-[#DDEEFF]/60 p-4">
                  <p className="text-xs font-semibold text-[#1F5B94]">Tổng số câu</p>
                  <p className="mt-1 text-xl font-bold text-[#303247] tabular-nums">{meta.totalQuestions}</p>
                </div>
                <div className="rounded-2xl border border-[#BEEBD4] bg-[#DDF5E9]/70 p-4">
                  <p className="text-xs font-semibold text-[#1F6E4C]">Số câu đúng</p>
                  <p className="mt-1 text-xl font-bold text-[#1F6E4C] tabular-nums">{score.correctCount}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOutcomeFilter("WRONG");
                    document.getElementById("review-details")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="rounded-2xl border border-[#F8C6D8] bg-[#FFE1EC]/70 p-4 text-left transition-colors hover:bg-[#FFE1EC] cursor-pointer"
                  title="Bấm để lọc danh sách câu sai và xem giải thích"
                >
                  <p className="text-xs font-semibold text-[#9E2F5A]">Số câu sai</p>
                  <p className="mt-1 text-xl font-bold text-[#9E2F5A] tabular-nums">{score.incorrectCount}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-[#9E2F5A]/80">Bấm để xem giải thích</p>
                </button>
                <div className="rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC] p-4">
                  <p className="text-xs font-semibold text-[#55576A]">Chưa trả lời</p>
                  <p className="mt-1 text-xl font-bold text-[#303247] tabular-nums">{score.unansweredCount}</p>
                </div>
              </div>

              <div className="h-48 w-full rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC]/60 p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECE8F2" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#55576A" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#55576A" }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #ECE8F2",
                        boxShadow: "0 10px 25px -8px rgba(48,50,71,0.12)",
                      }}
                    />
                    <Bar dataKey="count" name="Số câu" radius={[8, 8, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : null}
        </Card>

        {access.canReviewQuestions && reviewItems.length > 0 ? (() => {
          const wrongItems = reviewItems.filter(
            (it) => it.outcome === "INCORRECT" || it.outcome === "PARTIAL" || it.outcome === "UNANSWERED"
          );
          const correctItems = reviewItems.filter((it) => it.outcome === "CORRECT");
          const unansweredItems = reviewItems.filter((it) => it.outcome === "UNANSWERED");

          const filteredItems =
            outcomeFilter === "WRONG"
              ? wrongItems
              : outcomeFilter === "CORRECT"
                ? correctItems
                : outcomeFilter === "UNANSWERED"
                  ? unansweredItems
                  : reviewItems;

          return (
            <div id="review-details" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ECE8F2] bg-white p-4 shadow-[var(--shadow-soft-xs)]">
                <div>
                  <h2 className="text-lg font-bold text-[#303247]">Chi tiết bài làm</h2>
                  <p className="text-xs text-[#6E7085] tabular-nums">
                    Đang hiển thị {filteredItems.length} / {reviewItems.length} câu hỏi
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6E7085] mr-1">
                    <Filter className="h-3.5 w-3.5" /> Lọc:
                  </span>
                  {(
                    [
                      { key: "ALL", label: "Tất cả", count: reviewItems.length, tone: "brand" },
                      { key: "WRONG", label: "Câu sai & thiếu ý", count: wrongItems.length, tone: "pink" },
                      { key: "CORRECT", label: "Câu đúng", count: correctItems.length, tone: "mint" },
                      { key: "UNANSWERED", label: "Bỏ trống", count: unansweredItems.length, tone: "neutral" },
                    ] as const
                  ).map((tab) => {
                    const active = outcomeFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setOutcomeFilter(tab.key)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? tab.key === "WRONG"
                              ? "border-[#E97880] bg-[#FFE1EC] text-[#9E2F5A]"
                              : tab.key === "CORRECT"
                                ? "border-[#56B98C] bg-[#DDF5E9] text-[#1F6E4C]"
                                : "border-[#8175D8] bg-[#E9E2FF] text-[#5346A8]"
                            : "border-[#ECE8F2] bg-[#F7F7FC] text-[#55576A] hover:bg-white hover:border-[#DCD5EA]"
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className="rounded-full bg-white/85 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setShowExplanations((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      showExplanations
                        ? "border-[#DDD4FB] bg-[#F5F2FF] text-[#5346A8]"
                        : "border-[#ECE8F2] bg-white text-[#6E7085]"
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {showExplanations ? "Đang hiện giải thích" : "Hiện giải thích"}
                  </button>
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <Card className="p-8 text-center space-y-2">
                  <CheckCircle2 className="mx-auto h-9 w-9 text-[#1F6E4C]" />
                  <p className="text-sm font-bold text-[#303247]">
                    {outcomeFilter === "WRONG"
                      ? "Xuất sắc! Bạn không có câu sai hoặc thiếu ý nào trong bài thi này."
                      : "Không có câu hỏi nào thuộc bộ lọc đã chọn."}
                  </p>
                  <Button variant="outline" size="sm" onClick={() => setOutcomeFilter("ALL")}>
                    Xem tất cả {reviewItems.length} câu
                  </Button>
                </Card>
              ) : null}

              {filteredItems.map((item) => {
                const isWrongOrPartial =
                  item.outcome === "INCORRECT" ||
                  item.outcome === "PARTIAL" ||
                  item.outcome === "UNANSWERED";

                const tfRows =
                  item.questionType === "TRUE_FALSE" && Array.isArray(item.options)
                    ? (item.options as { id?: string; label?: string; text?: string }[])
                    : null;
                const tfStudentMap =
                  item.studentAnswer && typeof item.studentAnswer === "object"
                    ? ((item.studentAnswer as { statements?: Record<string, boolean | null> }).statements ?? {})
                    : {};
                const tfCorrectMap =
                  item.correctAnswer && typeof item.correctAnswer === "object" && !Array.isArray(item.correctAnswer)
                    ? (item.correctAnswer as Record<string, boolean>)
                    : {};

                return (
                  <Card
                    key={item.questionId}
                    className={`p-5 space-y-3.5 ${
                      isWrongOrPartial ? "border-[#F8C6D8]" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-[#E9E2FF] px-2.5 py-0.5 text-xs font-bold text-[#5346A8]">
                          Câu {item.orderIndex}
                        </span>
                        <Badge tone="neutral">{QUESTION_TYPE_LABELS[item.questionType]}</Badge>
                      </div>
                      {item.outcome ? (
                        <Badge
                          tone={
                            item.outcome === "CORRECT"
                              ? "mint"
                              : item.outcome === "PARTIAL"
                                ? "butter"
                                : item.outcome === "PENDING_MANUAL"
                                  ? "sky"
                                  : "pink"
                          }
                        >
                          {item.outcome === "CORRECT" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : item.outcome === "INCORRECT" ? (
                            <XCircle className="h-3.5 w-3.5" />
                          ) : (
                            <MinusCircle className="h-3.5 w-3.5" />
                          )}
                          {item.earnedScore !== null ? `${item.earnedScore}/${item.maxScore} điểm` : item.outcome}
                        </Badge>
                      ) : null}
                    </div>

                    <RichContent
                      content={item.content}
                      media={item.media}
                      codeSnippet={item.codeSnippet}
                    />

                    {tfRows && tfRows.length > 0 ? (
                      <div className="space-y-2 rounded-xl border border-[#ECE8F2] bg-[#F7F7FC]/70 p-3.5 text-xs">
                        <p className="font-bold text-[#303247]">Đối chiếu từng mệnh đề Đúng / Sai:</p>
                        <div className="space-y-2">
                          {tfRows.map((st, stIdx) => {
                            const sid = String(st.id ?? String.fromCharCode(97 + stIdx));
                            const stuVal = tfStudentMap[sid];
                            const corVal = tfCorrectMap[sid];
                            const hasKey = access.canSeeCorrectAnswer && typeof corVal === "boolean";
                            const matched = hasKey && stuVal === corVal;
                            return (
                              <div
                                key={sid}
                                className={`flex flex-col gap-1.5 rounded-xl border p-2.5 sm:flex-row sm:items-center sm:justify-between ${
                                  hasKey
                                    ? matched
                                      ? "border-[#BEEBD4] bg-[#DDF5E9]/45"
                                      : "border-[#F8C6D8] bg-[#FFE1EC]/45"
                                    : "border-[#ECE8F2] bg-white"
                                }`}
                              >
                                <div className="min-w-0 flex-1 text-[#303247]">
                                  <span className="font-bold mr-1.5">{sid})</span>
                                  <RichContent content={String(st.text ?? "")} className="inline" />
                                </div>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <span className="rounded-lg bg-white px-2 py-0.5 font-semibold text-[#55576A] border border-[#ECE8F2]">
                                    Bạn chọn: {stuVal === true ? "Đúng" : stuVal === false ? "Sai" : "Chưa chọn"}
                                  </span>
                                  {hasKey ? (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-bold ${
                                        matched
                                          ? "bg-[#DDF5E9] text-[#1F6E4C]"
                                          : "bg-[#FFE1EC] text-[#9E2F5A]"
                                      }`}
                                    >
                                      {matched ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                                      Đáp án: {corVal ? "Đúng" : "Sai"}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2 text-xs">
                        <div className="rounded-xl border border-[#ECE8F2] bg-[#F7F7FC] p-3.5">
                          <p className="font-bold text-[#55576A] mb-1">Câu trả lời của bạn:</p>
                          <div className="text-[#303247] break-words">
                            <RichContent content={formatAnswerLabel(item, item.studentAnswer, true)} />
                          </div>
                        </div>

                        {access.canSeeCorrectAnswer && item.correctAnswer !== undefined ? (
                          <div className="rounded-xl border border-[#BEEBD4] bg-[#DDF5E9]/70 p-3.5">
                            <p className="font-bold text-[#1F6E4C] mb-1">Đáp án chuẩn:</p>
                            <div className="font-medium text-[#1F6E4C] break-words">
                              <RichContent content={formatAnswerLabel(item, item.correctAnswer, false)} />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}

                    {item.manualFeedback ? (
                      <div className="rounded-xl border border-[#C5E0FA] bg-[#DDEEFF]/70 p-3.5 text-xs text-[#1F5B94]">
                        <strong>Nhận xét của giám khảo:</strong> {item.manualFeedback}
                      </div>
                    ) : null}

                    {showExplanations && access.canSeeExplanation ? (
                      item.explanation ? (
                        <div
                          className={`rounded-xl border p-4 text-sm ${
                            isWrongOrPartial
                              ? "border-[#DDD4FB] bg-[#F5F2FF]"
                              : "border-[#ECE8F2] bg-white"
                          }`}
                        >
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5346A8] mb-1.5">
                            <BookOpen className="h-3.5 w-3.5" />
                            {isWrongOrPartial ? "Giải thích chi tiết để hiểu bài:" : "Lời giải chi tiết:"}
                          </p>
                          <RichContent content={item.explanation} />
                        </div>
                      ) : isWrongOrPartial && access.canSeeCorrectAnswer && item.correctAnswer !== undefined ? (
                        <div className="rounded-xl border border-[#F6E0A2] bg-[#FFF1C9]/60 p-3.5 text-xs text-[#83580D]">
                          <strong>Ghi chú đối chiếu:</strong> Bạn chọn{" "}
                          <span className="font-semibold">{formatAnswerLabel(item, item.studentAnswer, true)}</span>, trong khi đáp án đúng là{" "}
                          <span className="font-bold">{formatAnswerLabel(item, item.correctAnswer, false)}</span>.
                        </div>
                      ) : null
                    ) : null}
                  </Card>
                );
              })}
            </div>
          );
        })() : (
          <Card className="p-6 text-center text-sm text-[#55576A]">
            Cấu hình kỳ thi hiện không cho phép xem lại chi tiết đề và đáp án.
          </Card>
        )}
      </main>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteResult}
        loading={deleting}
        title="Xóa bài làm này?"
        description="Toàn bộ đáp án và kết quả bài thi này sẽ bị xóa vĩnh viễn và hệ thống sẽ hoàn lại 1 lượt thi cho bạn."
        confirmLabel="Xóa bài làm"
      />
    </div>
  );
}

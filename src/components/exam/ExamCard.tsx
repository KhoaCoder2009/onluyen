import React from "react";
import Link from "next/link";
import { Award, Calendar, Clock, HelpCircle, KeyRound, Play } from "lucide-react";
import { Badge, Card } from "@/components/ui/Surface";
import { Button } from "@/components/ui/Button";
import { getSubjectMeta } from "@/lib/subjects-meta";
import { EXAM_STATUS_LABELS, type ExamStatus } from "@/lib/types";
import { formatDateTimeVi } from "@/lib/utils";

export interface ExamCardItem {
  id: string;
  title: string;
  subjectName: string;
  subjectSlug?: string;
  grade: string;
  examType: string;
  durationMinutes: number;
  totalPoints: number;
  attemptLimit?: number;
  accessMode?: string;
  examStartAt: string | null;
  examEndAt: string | null;
  effectiveStatus: ExamStatus;
  questionCount: number;
  attemptsUsed?: number;
  hasParticipated?: boolean;
  activeSessionId?: string | null;
  latestCompletedSessionId?: string | null;
  canViewResult?: boolean;
}

export function ExamCard({ exam }: { exam: ExamCardItem }) {
  const subjectSlug = exam.subjectSlug || "";
  const subjectMeta = subjectSlug ? getSubjectMeta(subjectSlug, exam.subjectName) : null;

  const statusTone =
    exam.effectiveStatus === "OPEN"
      ? "mint"
      : exam.effectiveStatus === "SCHEDULED"
        ? "sky"
        : "neutral";

  const statusText =
    exam.effectiveStatus === "SCHEDULED"
      ? "Sắp mở"
      : EXAM_STATUS_LABELS[exam.effectiveStatus] || exam.effectiveStatus;

  const attemptLimit = exam.attemptLimit ?? 1;
  const attemptsUsed = exam.attemptsUsed ?? 0;

  return (
    <Card
      interactive
      className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:flex-row lg:items-center"
    >
      <div className="min-w-0 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusTone}>
            {statusText}
          </Badge>

          {subjectMeta ? (
            <span
              className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
              style={{
                backgroundColor: subjectMeta.palette.bg,
                borderColor: subjectMeta.palette.border,
                color: subjectMeta.palette.ink,
              }}
            >
              {exam.subjectName}
            </span>
          ) : (
            <Badge tone="brand">{exam.subjectName}</Badge>
          )}

          <Badge tone="neutral">Khối {exam.grade}</Badge>
          {exam.examType ? <Badge tone="neutral">{exam.examType}</Badge> : null}

          {exam.accessMode === "ACCESS_CODE" ? (
            <Badge tone="butter">
              <KeyRound className="h-3 w-3" />
              Cần mã dự thi
            </Badge>
          ) : null}

          {exam.hasParticipated ? (
            <Badge tone={exam.activeSessionId ? "peach" : "lavender"}>
              {exam.activeSessionId ? "Đang làm bài" : "Đã hoàn thành"}
            </Badge>
          ) : null}
        </div>

        <h3 className="text-base sm:text-lg font-bold text-[#303247] leading-snug">
          <Link
            href={`/exams/${exam.id}`}
            className="transition-colors duration-150 hover:text-[var(--brand-primary)] hover:underline"
          >
            {exam.title}
          </Link>
        </h3>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#55576A] tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5 text-[#6E7085]" />
            {exam.questionCount} câu hỏi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#6E7085]" />
            {exam.durationMinutes} phút
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-[#6E7085]" />
            {exam.totalPoints} điểm
          </span>
          {exam.attemptLimit !== undefined ? (
            <span
              className={
                attemptsUsed >= attemptLimit
                  ? "font-semibold text-[#9E2F5A]"
                  : "font-semibold text-[#5346A8]"
              }
            >
              {attemptsUsed >= attemptLimit
                ? `Hết lượt (${attemptsUsed}/${attemptLimit})`
                : `Lượt làm: ${attemptsUsed}/${attemptLimit} (Còn ${Math.max(0, attemptLimit - attemptsUsed)})`}
            </span>
          ) : null}
          {exam.examEndAt ? (
            <span className="inline-flex items-center gap-1.5 text-[#6E7085]">
              <Calendar className="h-3.5 w-3.5" />
              Hạn: {formatDateTimeVi(exam.examEndAt)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {exam.canViewResult && exam.latestCompletedSessionId ? (
          <Link href={`/exam/${exam.latestCompletedSessionId}/result`}>
            <Button variant="outline" size="sm">
              Xem kết quả
            </Button>
          </Link>
        ) : null}

        <Link href={`/exams/${exam.id}`}>
          <Button variant="outline" size="sm">
            Xem chi tiết
          </Button>
        </Link>

        {exam.activeSessionId ? (
          <Link href={`/exam/${exam.activeSessionId}`}>
            <Button size="sm">
              <Play className="h-3.5 w-3.5" />
              Tiếp tục
            </Button>
          </Link>
        ) : exam.effectiveStatus === "OPEN" && attemptsUsed < attemptLimit ? (
          <Link href={`/exams/${exam.id}`}>
            <Button size="sm">Vào thi</Button>
          </Link>
        ) : null}
      </div>
    </Card>
  );
}

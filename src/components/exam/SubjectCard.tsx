import React from "react";
import Link from "next/link";
import { ArrowRight, FileText, HelpCircle } from "lucide-react";
import { SubjectCornerArt, SubjectEmblem } from "@/components/shared/SubjectArtwork";
import { Badge } from "@/components/ui/Surface";
import { getSubjectMeta } from "@/lib/subjects-meta";

export interface SubjectCardData {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  openExamCount: number;
  scheduledExamCount?: number;
  totalExamCount?: number;
  questionCount: number;
}

export function SubjectCard({ subject }: { subject: SubjectCardData }) {
  const meta = getSubjectMeta(subject.slug, subject.name);
  const { palette } = meta;
  const openCount = subject.openExamCount ?? 0;
  const scheduledCount = subject.scheduledExamCount ?? 0;
  const totalExams = subject.totalExamCount ?? openCount + scheduledCount;

  const statusTone =
    openCount > 0 ? "mint" : scheduledCount > 0 ? "sky" : "neutral";
  const statusText =
    openCount > 0
      ? `${openCount} đề đang mở`
      : scheduledCount > 0
        ? `${scheduledCount} đề sắp mở`
        : "Chưa mở đề";

  return (
    <article
      className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border bg-white p-5 sm:p-6 shadow-[var(--shadow-soft-sm)] transition-[transform,box-shadow,border-color,background-color] duration-200 ease-[var(--ease-out)] hover:-translate-y-1 hover:shadow-[var(--shadow-soft-md)]"
      style={{
        borderColor: palette.border,
      }}
    >
      {/* Subtle pastel top corner glow & 2.5D clay art */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-55 transition-opacity duration-200 group-hover:opacity-85"
        style={{ backgroundColor: palette.softBg }}
        aria-hidden="true"
      />
      <SubjectCornerArt
        slug={subject.slug}
        icon={subject.icon}
        className="pointer-events-none absolute right-1 top-8 h-24 w-28 opacity-50 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      />

      <div className="relative space-y-4">
        <div className="flex items-start justify-between gap-3">
          <SubjectEmblem
            slug={subject.slug}
            icon={subject.icon}
            name={subject.name}
            size="lg"
            className="group-hover:scale-105 group-hover:-rotate-3"
          />
          <Badge tone={statusTone} className="mt-0.5">
            {openCount > 0 ? (
              <span className="h-1.5 w-1.5 rounded-full bg-[#27895F]" />
            ) : null}
            {statusText}
          </Badge>
        </div>

        <div className="space-y-1.5">
          <p
            className="text-xs font-bold tracking-wide"
            style={{ color: palette.ink }}
          >
            {meta.groupLabel}
          </p>
          <h3 className="text-lg font-bold tracking-[-0.015em] text-[#303247]">
            <Link
              href={`/subjects/${subject.slug}`}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:underline"
            >
              {subject.name}
            </Link>
          </h3>
          <p className="text-sm leading-relaxed text-[#55576A] line-clamp-2">
            {subject.description}
          </p>
        </div>
      </div>

      <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE8F2] pt-4">
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#55576A] tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-[#6E7085]" />
            {totalExams} đề thi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5 text-[#6E7085]" />
            {subject.questionCount} câu hỏi
          </span>
        </div>

        <span
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-[transform,background-color] duration-150 group-hover:translate-x-0.5"
          style={{
            backgroundColor: palette.bg,
            color: palette.ink,
          }}
        >
          <span>Xem đề</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </article>
  );
}

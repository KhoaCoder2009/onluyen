"use client";

import React, { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, RotateCcw } from "lucide-react";
import { ExamCard, type ExamCardItem } from "@/components/exam/ExamCard";
import { StudentShell } from "@/components/layout/StudentShell";
import { SubjectCornerArt, SubjectEmblem } from "@/components/shared/SubjectArtwork";
import { SubjectIcon } from "@/components/shared/SubjectIcon";
import { Button } from "@/components/ui/Button";
import { Dropdown, EmptyState, SearchBar, Skeleton, Tabs } from "@/components/ui/Surface";
import { getSubjectMeta } from "@/lib/subjects-meta";
import type { AuthUser } from "@/lib/types";

interface SwitcherSubject {
  id: string;
  name: string;
  slug: string;
  icon: string;
  openExamCount: number;
}

interface StatusCounts {
  ALL: number;
  OPEN: number;
  SCHEDULED: number;
  ENDED: number;
  PARTICIPATED: number;
  NOT_PARTICIPATED: number;
}

const STATUS_TABS: { key: keyof StatusCounts; label: string }[] = [
  { key: "ALL", label: "Tất cả đề thi" },
  { key: "OPEN", label: "Đang mở" },
  { key: "SCHEDULED", label: "Sắp mở" },
  { key: "ENDED", label: "Đã kết thúc" },
  { key: "PARTICIPATED", label: "Đã tham gia" },
  { key: "NOT_PARTICIPATED", label: "Chưa tham gia" },
];

const GRADE_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Mọi khối" },
  { value: "10", label: "K10" },
  { value: "11", label: "K11" },
  { value: "12", label: "K12" },
];

export default function SubjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [subject, setSubject] = useState<{
    name: string;
    icon: string;
    description: string;
    questionCount: number;
  } | null>(null);
  const [allSubjects, setAllSubjects] = useState<SwitcherSubject[]>([]);
  const [exams, setExams] = useState<ExamCardItem[]>([]);
  const [counts, setCounts] = useState<StatusCounts>({
    ALL: 0,
    OPEN: 0,
    SCHEDULED: 0,
    ENDED: 0,
    PARTICIPATED: 0,
    NOT_PARTICIPATED: 0,
  });
  const [examTypes, setExamTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<keyof StatusCounts>("ALL");
  const [gradeFilter, setGradeFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => setUser(d.user ?? null));
  }, []);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      if (gradeFilter) qs.set("grade", gradeFilter);
      if (typeFilter) qs.set("examType", typeFilter);
      const res = await fetch(`/api/subjects/${slug}?${qs.toString()}`);
      const data = await res.json();
      setSubject(data.subject || null);
      setExams(
        (data.exams || []).map((ex: ExamCardItem) => ({
          ...ex,
          subjectSlug: slug,
        }))
      );
      setAllSubjects(data.allSubjects || []);
      if (data.counts) setCounts(data.counts);
      if (Array.isArray(data.examTypes)) setExamTypes(data.examTypes);
    } finally {
      setLoading(false);
    }
  }, [slug, statusFilter, gradeFilter, typeFilter]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const displayedExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return exams;
    return exams.filter((ex) =>
      `${ex.title} ${ex.examType} ${ex.grade}`.toLowerCase().includes(q)
    );
  }, [exams, searchQuery]);

  const hasActiveFilter =
    statusFilter !== "ALL" || gradeFilter !== "" || typeFilter !== "" || searchQuery !== "";
  const subjectMeta = getSubjectMeta(slug, subject?.name);
  const { palette } = subjectMeta;

  const statusTabItems = STATUS_TABS.map((t) => ({
    key: t.key,
    label: t.label,
    count: counts[t.key],
  }));

  const examTypeOptions = [
    { value: "", label: "Tất cả loại kỳ thi" },
    ...examTypes.map((et) => ({ value: et, label: et })),
  ];

  return (
    <StudentShell
      user={user}
      initialSubjects={allSubjects}
      pageTitle={subject ? `Môn ${subject.name}` : "Đề thi theo môn"}
    >
      <div className="space-y-6">
        {/* 1-Click Horizontal Subject Switcher Strip */}
        {allSubjects.length > 0 ? (
          <nav
            className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-label="Chuyển nhanh môn thi"
          >
            {allSubjects.map((s) => {
              const active = s.slug === slug;
              const sPalette = getSubjectMeta(s.slug, s.name).palette;
              return (
                <Link
                  key={s.id}
                  href={`/subjects/${s.slug}`}
                  style={
                    active
                      ? {
                          backgroundColor: sPalette.bg,
                          borderColor: sPalette.border,
                          color: sPalette.ink,
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-[background-color,border-color,color] duration-150 ${
                    active
                      ? "shadow-[var(--shadow-soft-xs)]"
                      : "border-[#ECE8F2] bg-white text-[#55576A] hover:bg-[#F7F7FC] hover:text-[#303247]"
                  }`}
                >
                  <SubjectIcon icon={s.icon} className="h-3.5 w-3.5 shrink-0" />
                  <span>{s.name}</span>
                  {s.openExamCount > 0 ? (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums"
                      style={{
                        backgroundColor: active ? "#FFFFFF" : sPalette.bg,
                        color: sPalette.ink,
                      }}
                    >
                      {s.openExamCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        ) : null}

        {/* Subject Hero Card tinted in subject's exact pastel identity */}
        <section
          className="relative overflow-hidden rounded-2xl border p-6 sm:p-7 shadow-[var(--shadow-soft-sm)]"
          style={{
            backgroundColor: palette.softBg,
            borderColor: palette.border,
          }}
        >
          <SubjectCornerArt
            slug={slug}
            icon={subject?.icon || "book"}
            className="pointer-events-none hidden md:block absolute right-6 top-1/2 -translate-y-1/2 h-32 w-40 opacity-85"
          />
          <div className="relative space-y-4">
            <Link
              href="/subjects"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#55576A] border border-[#ECE8F2] transition-colors hover:text-[#303247]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Tất cả môn thi</span>
            </Link>

            <div className="flex items-start gap-4">
              <SubjectEmblem
                slug={slug}
                icon={subject?.icon || "book"}
                name={subject?.name}
                size="lg"
              />
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-bold" style={{ color: palette.ink }}>
                  {subjectMeta.groupLabel}
                </p>
                <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-[#303247]">
                  {subject ? `Môn ${subject.name}` : "Đề thi theo môn"}
                </h1>
                {subject?.description ? (
                  <p className="max-w-[68ch] text-sm text-[#55576A] leading-relaxed">
                    {subject.description}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-semibold tabular-nums">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BEEBD4] bg-[#DDF5E9] px-3 py-1 text-[#1F6E4C]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#27895F]" />
                    {counts.OPEN} đề đang mở
                  </span>
                  {counts.SCHEDULED > 0 ? (
                    <span className="rounded-full border border-[#C5E0FA] bg-[#DDEEFF] px-3 py-1 text-[#1F5B94]">
                      {counts.SCHEDULED} sắp mở
                    </span>
                  ) : null}
                  <span className="rounded-full border border-[#ECE8F2] bg-white px-3 py-1 text-[#55576A]">
                    {counts.ALL} đề thi
                  </span>
                  {subject ? (
                    <span className="rounded-full border border-[#ECE8F2] bg-white px-3 py-1 text-[#55576A]">
                      {subject.questionCount} câu hỏi ngân hàng
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Unified Soft UI Filter Toolbar */}
        <div className="space-y-3">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <Tabs
              items={statusTabItems}
              value={statusFilter}
              onChange={setStatusFilter}
              ariaLabel="Lọc theo trạng thái đề thi"
            />

            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Tìm tên đề thi..."
              ariaLabel="Tìm đề thi theo tên"
              className="xl:w-64"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Lọc theo khối lớp"
              className="inline-flex items-center gap-1 rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC] p-1"
            >
              {GRADE_OPTIONS.map((g) => {
                const active = gradeFilter === g.value;
                return (
                  <button
                    key={g.value || "all"}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGradeFilter(g.value)}
                    className={`inline-flex h-8 items-center rounded-xl px-3 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                      active
                        ? "bg-white text-[#5346A8] shadow-[var(--shadow-soft-xs)] border border-[#DDD4FB]"
                        : "text-[#55576A] hover:text-[#303247] border border-transparent"
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>

            <Dropdown
              options={examTypeOptions}
              value={typeFilter}
              onChange={setTypeFilter}
              ariaLabel="Lọc theo loại kỳ thi"
              align="left"
            />

            {hasActiveFilter ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatusFilter("ALL");
                  setGradeFilter("");
                  setTypeFilter("");
                  setSearchQuery("");
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Xóa lọc
              </Button>
            ) : null}
          </div>
        </div>

        {/* Soft UI Exam Cards List */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
        ) : displayedExams.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="Chưa có đề thi phù hợp"
            description={
              hasActiveFilter
                ? "Thử chuyển sang trạng thái khác hoặc đặt lại bộ lọc để xem toàn bộ đề thi của môn."
                : "Hiện môn học này chưa có đề thi nào được mở. Bạn có thể quay lại sau hoặc thử môn khác."
            }
            action={
              hasActiveFilter ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStatusFilter("ALL");
                    setGradeFilter("");
                    setTypeFilter("");
                    setSearchQuery("");
                  }}
                >
                  Xem tất cả đề thi
                </Button>
              ) : (
                <Link href="/subjects">
                  <Button variant="outline" size="sm">
                    Quay lại danh sách môn
                  </Button>
                </Link>
              )
            }
          />
        ) : (
          <div className="space-y-3.5">
            {displayedExams.map((ex) => (
              <ExamCard key={ex.id} exam={ex} />
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}

"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BookOpen } from "lucide-react";
import { AccessCodeCard } from "@/components/exam/AccessCodeCard";
import { SubjectCard } from "@/components/exam/SubjectCard";
import { StudentShell } from "@/components/layout/StudentShell";
import { Button } from "@/components/ui/Button";
import { EmptyState, SearchBar, Skeleton, Tabs } from "@/components/ui/Surface";
import { getSubjectMeta, SUBJECT_GROUPS, type SubjectGroupKey } from "@/lib/subjects-meta";
import type { AuthUser, ExamStatus } from "@/lib/types";

interface FeaturedExamSummary {
  id: string;
  title: string;
  durationMinutes: number;
  questionCount: number;
  effectiveStatus: ExamStatus;
}

interface SubjectDirectoryItem {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  openExamCount: number;
  scheduledExamCount: number;
  totalExamCount: number;
  questionCount: number;
  featuredExam: FeaturedExamSummary | null;
}

export default function SubjectsPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [subjects, setSubjects] = useState<SubjectDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [groupFilter, setGroupFilter] = useState<SubjectGroupKey>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => (r.ok ? r.json() : { user: null })),
      fetch("/api/subjects").then((r) => r.json()),
    ])
      .then(([me, sub]) => {
        setUser(me.user ?? null);
        setSubjects(sub.subjects || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const totals = useMemo(() => {
    return subjects.reduce(
      (acc, s) => ({
        open: acc.open + (s.openExamCount ?? 0),
        scheduled: acc.scheduled + (s.scheduledExamCount ?? 0),
        questions: acc.questions + (s.questionCount ?? 0),
      }),
      { open: 0, scheduled: 0, questions: 0 }
    );
  }, [subjects]);

  const groupCounts = useMemo(() => {
    return {
      ALL: subjects.length,
      STEM: subjects.filter((s) => getSubjectMeta(s.slug, s.name).group === "STEM").length,
      SOCIAL: subjects.filter((s) => getSubjectMeta(s.slug, s.name).group === "SOCIAL").length,
      OPEN_ONLY: subjects.filter((s) => s.openExamCount > 0).length,
    };
  }, [subjects]);

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subjects.filter((sub) => {
      const meta = getSubjectMeta(sub.slug, sub.name);
      if (groupFilter === "STEM" && meta.group !== "STEM") return false;
      if (groupFilter === "SOCIAL" && meta.group !== "SOCIAL") return false;
      if (groupFilter === "OPEN_ONLY" && sub.openExamCount <= 0) return false;
      if (q) {
        const hay = `${sub.name} ${sub.description} ${meta.groupLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subjects, groupFilter, searchQuery]);

  const tabItems = SUBJECT_GROUPS.map((grp) => ({
    key: grp.key,
    label: grp.label,
    count: groupCounts[grp.key],
  }));

  return (
    <StudentShell user={user} initialSubjects={subjects} pageTitle="Danh sách Môn thi">
      <div className="space-y-6">
        {/* Soft Header Section */}
        <section className="rounded-2xl border border-[#C5E0FA] bg-[#F0F7FF] p-6 shadow-[var(--shadow-soft-xs)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-[#303247]">
                Danh sách Môn thi
              </h1>
              <p className="max-w-[64ch] text-sm text-[#55576A] leading-relaxed">
                Chọn môn học để xem bộ đề kiểm tra, theo dõi lịch mở đề và bước vào phòng thi.
              </p>
            </div>
            {!loading ? (
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#1F5B94] tabular-nums">
                <span className="rounded-full bg-white px-3 py-1 border border-[#C5E0FA]">
                  {subjects.length} môn học
                </span>
                <span className="rounded-full bg-[#DDF5E9] text-[#1F6E4C] px-3 py-1 border border-[#BEEBD4]">
                  {totals.open} đề đang mở
                </span>
                <span className="rounded-full bg-white px-3 py-1 border border-[#C5E0FA]">
                  {totals.questions} câu hỏi ngân hàng
                </span>
              </div>
            ) : null}
          </div>
        </section>

        {/* Access Code Card */}
        <AccessCodeCard />

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <Tabs
            items={tabItems}
            value={groupFilter}
            onChange={setGroupFilter}
            ariaLabel="Lọc theo nhóm môn học"
          />
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Tìm môn thi..."
            ariaLabel="Tìm môn thi"
            clearLabel="Xóa từ khóa tìm kiếm"
            className="md:w-72"
          />
        </div>

        {/* Subjects Pastel Card Grid */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-56 w-full rounded-2xl" />
            ))}
          </div>
        ) : filteredSubjects.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title="Không tìm thấy môn thi phù hợp"
            description="Thử đổi nhóm môn hoặc xóa từ khóa tìm kiếm để xem toàn bộ môn học."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setGroupFilter("ALL");
                  setSearchQuery("");
                }}
              >
                Đặt lại bộ lọc
              </Button>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredSubjects.map((sub) => (
              <SubjectCard key={sub.id} subject={sub} />
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}

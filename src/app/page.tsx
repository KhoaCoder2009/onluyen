import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calendar, History } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { query, queryOne, toBool } from "@/lib/db";
import { computeEffectiveExamStatus } from "@/lib/exams/lifecycle";
import { canStudentViewResultScore } from "@/lib/security/sanitizer";
import { AccessCodeCard } from "@/components/exam/AccessCodeCard";
import { ExamCard } from "@/components/exam/ExamCard";
import { SubjectCard } from "@/components/exam/SubjectCard";
import { StudentShell } from "@/components/layout/StudentShell";
import { WelcomeAcademicArt } from "@/components/shared/SubjectArtwork";
import { Button } from "@/components/ui/Button";
import { Badge, Card, EmptyState } from "@/components/ui/Surface";
import type { ExamStatus, ResultPolicy } from "@/lib/types";
import { formatDateTimeVi } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentHomePage() {
  const user = await getCurrentUser();

  let unreadCount = 0;
  if (user) {
    const row = await queryOne<{ c: number }>(
      `SELECT COUNT(*) AS c FROM notifications WHERE user_id = $1 AND is_read = $2`,
      [user.id, false]
    );
    unreadCount = Number(row?.c ?? 0);
  }

  const [subjects, examRows, qCountRows] = await Promise.all([
    query<{
      id: string;
      name: string;
      slug: string;
      icon: string;
      description: string;
    }>(
      `SELECT id, name, slug, icon, description
       FROM subjects
       WHERE is_active = $1
       ORDER BY sort_order ASC, name ASC`,
      [true]
    ),
    query<{
      id: string;
      title: string;
      subject_id: string;
      subject_name: string;
      subject_slug: string;
      grade: string;
      exam_type: string;
      duration_minutes: number;
      total_points: number;
      attempt_limit: number;
      access_mode: string;
      exam_start_at: string | null;
      exam_end_at: string | null;
      status: ExamStatus;
      question_count: number;
    }>(
      `SELECT e.id, e.title, e.subject_id, s.name AS subject_name, s.slug AS subject_slug,
              e.grade, e.exam_type, e.duration_minutes, e.total_points, e.attempt_limit,
              e.access_mode, e.exam_start_at, e.exam_end_at, e.status,
              COALESCE(eqc.cnt, 0) AS question_count
       FROM exams e
       INNER JOIN subjects s ON s.id = e.subject_id
       LEFT JOIN (
         SELECT exam_id, COUNT(*) AS cnt
         FROM exam_questions
         GROUP BY exam_id
       ) eqc ON eqc.exam_id = e.id
       WHERE e.status IN ('SCHEDULED', 'OPEN', 'ENDED', 'CLOSED') AND s.is_active = $1
       ORDER BY CASE WHEN e.status = 'OPEN' THEN 0 WHEN e.status = 'SCHEDULED' THEN 1 ELSE 2 END, e.created_at DESC`,
      [true]
    ),
    query<{ subject_id: string; c: number }>(
      `SELECT subject_id, COUNT(*) AS c
       FROM questions
       WHERE status = 'ACTIVE'
       GROUP BY subject_id`
    ),
  ]);

  const questionCountBySubject = new Map<string, number>();
  for (const row of qCountRows) {
    questionCountBySubject.set(row.subject_id, Number(row.c ?? 0));
  }

  const openCountBySubject = new Map<string, number>();
  const scheduledCountBySubject = new Map<string, number>();
  const totalExamCountBySubject = new Map<string, number>();

  const featuredExams = examRows
    .map((e) => {
      totalExamCountBySubject.set(
        e.subject_id,
        (totalExamCountBySubject.get(e.subject_id) ?? 0) + 1
      );
      const effectiveStatus = computeEffectiveExamStatus(e);
      if (effectiveStatus === "OPEN") {
        openCountBySubject.set(e.subject_id, (openCountBySubject.get(e.subject_id) ?? 0) + 1);
      } else if (effectiveStatus === "SCHEDULED") {
        scheduledCountBySubject.set(
          e.subject_id,
          (scheduledCountBySubject.get(e.subject_id) ?? 0) + 1
        );
      }
      return { ...e, effectiveStatus };
    })
    .filter((e) => e.effectiveStatus === "OPEN" || e.effectiveStatus === "SCHEDULED")
    .slice(0, 6);

  const totalOpenExams = Array.from(openCountBySubject.values()).reduce((sum, n) => sum + n, 0);
  const totalQuestions = Array.from(questionCountBySubject.values()).reduce((sum, n) => sum + n, 0);

  let recentHistory: {
    session_id: string;
    exam_title: string;
    subject_name: string;
    submitted_at: string | null;
    total_score: number;
    max_score: number;
    grading_status: string;
    canViewScore: boolean;
  }[] = [];

  if (user) {
    const histRows = await query<{
      session_id: string;
      exam_title: string;
      subject_name: string;
      submitted_at: string | null;
      total_score: number;
      max_score: number;
      grading_status: string;
      is_published: unknown;
      result_policy: ResultPolicy;
      exam_end_at: string | null;
      exam_status: ExamStatus;
    }>(
      `SELECT r.session_id, e.title AS exam_title, s.name AS subject_name,
              es.submitted_at, r.total_score, r.max_score, r.grading_status,
              r.is_published, e.result_policy, e.exam_end_at, e.status AS exam_status
       FROM results r
       INNER JOIN exam_sessions es ON es.id = r.session_id
       INNER JOIN exams e ON e.id = r.exam_id
       INNER JOIN subjects s ON s.id = e.subject_id
       WHERE r.student_id = $1
       ORDER BY r.created_at DESC
       LIMIT 5`,
      [user.id]
    );

    recentHistory = histRows.map((h) => ({
      session_id: h.session_id,
      exam_title: h.exam_title,
      subject_name: h.subject_name,
      submitted_at: h.submitted_at,
      total_score: Number(h.total_score),
      max_score: Number(h.max_score),
      grading_status: h.grading_status,
      canViewScore: canStudentViewResultScore({
        resultPolicy: h.result_policy,
        gradingStatus: h.grading_status,
        isPublished: toBool(h.is_published),
        examEndAt: h.exam_end_at,
        examStatus: computeEffectiveExamStatus({
          status: h.exam_status,
          exam_start_at: null,
          exam_end_at: h.exam_end_at,
        }),
      }).allowed,
    }));
  }

  const sidebarSubjects = subjects.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    icon: s.icon,
    openExamCount: openCountBySubject.get(s.id) ?? 0,
  }));

  return (
    <StudentShell
      user={user}
      unreadCount={unreadCount}
      initialSubjects={sidebarSubjects}
    >
      <div className="space-y-8">
        {/* Tactile Pastel Paper Hero */}
        <section className="paper-well relative overflow-hidden rounded-[22px] border border-[#DDD4FB] p-6 sm:p-8 shadow-[var(--shadow-soft-sm)]">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-3.5">
              <h1 className="text-2xl sm:text-[32px] font-bold tracking-[-0.025em] text-[#303247] leading-[1.15]">
                Luyện thi trực tuyến chuẩn xác, nhẹ nhàng mỗi ngày
              </h1>
              <p className="text-sm sm:text-base text-[#55576A] leading-relaxed">
                Chọn môn học, làm bài theo thời gian thực và xem lời giải chi tiết ngay sau khi nộp.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/subjects">
                  <Button size="lg">
                    <BookOpen className="h-4 w-4" />
                    Khám phá môn thi
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                {user ? (
                  <Link href="/history">
                    <Button variant="outline" size="lg">
                      <History className="h-4 w-4" />
                      Lịch sử làm bài
                    </Button>
                  </Link>
                ) : (
                  <Link href="/login">
                    <Button variant="outline" size="lg">
                      Đăng nhập thí sinh
                    </Button>
                  </Link>
                )}
              </div>
            </div>

            <WelcomeAcademicArt className="hidden sm:block h-36 w-52 lg:h-40 lg:w-60 shrink-0" />
          </div>

          <dl className="mt-6 grid grid-cols-3 divide-x divide-[#DDD4FB]/80 border-t border-[#DDD4FB]/80 pt-4">
            <div className="pr-4">
              <dt className="text-xs font-medium text-[#6E7085]">Môn học đang mở</dt>
              <dd className="mt-0.5 text-lg sm:text-xl font-bold text-[#303247] tabular-nums">
                {subjects.length}
              </dd>
            </div>
            <div className="px-4">
              <dt className="text-xs font-medium text-[#6E7085]">Đề thi sẵn sàng</dt>
              <dd className="mt-0.5 text-lg sm:text-xl font-bold text-[#5346A8] tabular-nums">
                {totalOpenExams}
              </dd>
            </div>
            <div className="pl-4">
              <dt className="text-xs font-medium text-[#6E7085]">Ngân hàng câu hỏi</dt>
              <dd className="mt-0.5 text-lg sm:text-xl font-bold text-[#303247] tabular-nums">
                {totalQuestions}
              </dd>
            </div>
          </dl>
        </section>

        {/* Prominent Access-Code Card */}
        <AccessCodeCard />

        {/* Subjects Grid */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h2 className="text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#303247]">
                Các môn thi trực tuyến
              </h2>
              <p className="text-xs font-medium text-[#6E7085]">
                Chọn môn để xem danh sách đề thi mới nhất và bắt đầu luyện tập.
              </p>
            </div>
            <Link
              href="/subjects"
              className="group inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold text-[#5346A8] transition-colors hover:bg-[#E9E2FF]"
            >
              <span>Xem tất cả môn</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>

          {subjects.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="Chưa có môn thi nào được kích hoạt"
              description="Quản trị viên sẽ sớm cập nhật danh sách môn thi."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {subjects.map((sub) => (
                <SubjectCard
                  key={sub.id}
                  subject={{
                    ...sub,
                    openExamCount: openCountBySubject.get(sub.id) ?? 0,
                    scheduledExamCount: scheduledCountBySubject.get(sub.id) ?? 0,
                    totalExamCount: totalExamCountBySubject.get(sub.id) ?? 0,
                    questionCount: questionCountBySubject.get(sub.id) ?? 0,
                  }}
                />
              ))}
            </div>
          )}
        </section>

        {/* Featured Open / Upcoming Exams (shown when exams exist) */}
        {featuredExams.length > 0 ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold tracking-[-0.02em] text-[#303247] flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#8175D8]" />
                Đề thi đang mở & sắp diễn ra
              </h2>
              <Link
                href="/subjects"
                className="text-xs font-semibold text-[#5346A8] hover:underline"
              >
                Tìm theo môn →
              </Link>
            </div>
            <div className="space-y-3">
              {featuredExams.map((ex) => (
                <ExamCard
                  key={ex.id}
                  exam={{
                    id: ex.id,
                    title: ex.title,
                    subjectName: ex.subject_name,
                    subjectSlug: ex.subject_slug,
                    grade: ex.grade,
                    examType: ex.exam_type,
                    durationMinutes: Number(ex.duration_minutes),
                    totalPoints: Number(ex.total_points),
                    attemptLimit: Number(ex.attempt_limit),
                    accessMode: ex.access_mode,
                    examStartAt: ex.exam_start_at,
                    examEndAt: ex.exam_end_at,
                    effectiveStatus: ex.effectiveStatus,
                    questionCount: Number(ex.question_count ?? 0),
                  }}
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* Recent History */}
        {user ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold tracking-[-0.02em] text-[#303247]">
                Kết quả gần đây
              </h2>
              <Link
                href="/history"
                className="text-xs font-semibold text-[#5346A8] hover:underline"
              >
                Xem toàn bộ lịch sử →
              </Link>
            </div>
            {recentHistory.length === 0 ? (
              <Card className="p-6 text-center text-sm text-[#55576A]">
                Bạn chưa hoàn thành bài thi nào. Chọn môn học ở trên hoặc nhập mã dự thi để bắt đầu.
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <div className="divide-y divide-[#ECE8F2]">
                  {recentHistory.map((h) => (
                    <div
                      key={h.session_id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-[#F7F7FC] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#303247]">{h.exam_title}</p>
                        <p className="text-xs text-[#6E7085]">
                          {h.subject_name} · Nộp lúc {formatDateTimeVi(h.submitted_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {h.canViewScore ? (
                          <span className="font-bold text-[#5346A8] tabular-nums">
                            {h.total_score.toFixed(2)}/{h.max_score}
                          </span>
                        ) : (
                          <Badge tone="butter">Chờ công bố</Badge>
                        )}
                        <Link href={`/exam/${h.session_id}/result`}>
                          <Button variant="outline" size="sm">
                            Chi tiết
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </section>
        ) : null}
      </div>
    </StudentShell>
  );
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getOrLoad, isFreshRequest } from "@/lib/cache";
import { query, queryOne, toBool } from "@/lib/db";
import { computeEffectiveExamStatus, type ExamRow } from "@/lib/exams/lifecycle";
import { canStudentViewResultScore } from "@/lib/security/sanitizer";
import type { AuthUser, ExamStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

interface UserSessionRow {
  id: string;
  exam_id: string;
  status: string;
  expires_at: string;
  grading_status: string | null;
  is_published: unknown;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const fresh = isFreshRequest(request);
  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status") || "ALL";
  const gradeFilter = searchParams.get("grade") || "";
  const typeFilter = searchParams.get("examType") || "";

  const userPromise = getCurrentUser();

  const catalogPromise = getOrLoad(
    `subject_detail:raw:${slug}`,
    15_000,
    async () => {
      const [allSubjectRows, examRows, questionCountRow, allOpenExamRows] = await Promise.all([
        query<{ id: string; name: string; slug: string; icon: string; description: string }>(
          `SELECT id, name, slug, icon, description FROM subjects WHERE is_active = $1 ORDER BY sort_order ASC, name ASC`,
          [true]
        ),
        query<ExamRow & { question_count: number }>(
          `SELECT e.*,
                  COALESCE(eqc.cnt, 0) AS question_count
           FROM exams e
           INNER JOIN subjects s ON s.id = e.subject_id
           LEFT JOIN (
             SELECT exam_id, COUNT(*) AS cnt
             FROM exam_questions
             GROUP BY exam_id
           ) eqc ON eqc.exam_id = e.id
           WHERE s.slug = $1 AND s.is_active = $2 AND e.status IN ('SCHEDULED', 'OPEN', 'ENDED', 'CLOSED')
           ORDER BY e.created_at DESC`,
          [slug, true]
        ),
        queryOne<{ c: number }>(
          `SELECT COUNT(*) AS c
           FROM questions q
           INNER JOIN subjects s ON s.id = q.subject_id
           WHERE s.slug = $1 AND s.is_active = $2 AND q.status = 'ACTIVE'`,
          [slug, true]
        ),
        query<{
          id: string;
          subject_id: string;
          status: ExamStatus;
          exam_start_at: string | null;
          exam_end_at: string | null;
        }>(`SELECT id, subject_id, status, exam_start_at, exam_end_at FROM exams WHERE status IN ('OPEN', 'SCHEDULED')`),
      ]);
      const subject = allSubjectRows.find((s) => s.slug === slug) ?? null;
      return { subject, allSubjectRows, examRows, questionCountRow, allOpenExamRows };
    },
    fresh
  );

  const userSessionsPromise = userPromise.then(async (user): Promise<{
    user: AuthUser | null;
    userSessions: UserSessionRow[];
  }> => {
    if (!user) return { user: null, userSessions: [] };
    const userSessions = await getOrLoad(
      `user_sessions:${user.id}`,
      10_000,
      async () =>
        query<UserSessionRow>(
          `SELECT es.id, es.exam_id, es.status, es.expires_at, r.grading_status, r.is_published
           FROM exam_sessions es
           LEFT JOIN results r ON r.session_id = es.id
           WHERE es.student_id = $1`,
          [user.id]
        ),
      fresh
    );
    return { user, userSessions };
  });

  const [catalog, authInfo] = await Promise.all([catalogPromise, userSessionsPromise]);
  const { subject, allSubjectRows, examRows, questionCountRow, allOpenExamRows } = catalog;

  if (!subject) {
    return NextResponse.json({ error: "Không tìm thấy môn thi." }, { status: 404 });
  }

  const openBySubject = new Map<string, number>();
  for (const e of allOpenExamRows) {
    if (computeEffectiveExamStatus(e) === "OPEN") {
      openBySubject.set(e.subject_id, (openBySubject.get(e.subject_id) ?? 0) + 1);
    }
  }

  const sessionMap = new Map<
    string,
    {
      attemptsUsed: number;
      activeSessionId: string | null;
      latestCompletedSessionId: string | null;
      canViewResult: boolean;
    }
  >();

  if (authInfo.user) {
    const examById = new Map(examRows.map((e) => [e.id, e]));
    for (const s of authInfo.userSessions) {
      const cur = sessionMap.get(s.exam_id) || {
        attemptsUsed: 0,
        activeSessionId: null,
        latestCompletedSessionId: null,
        canViewResult: false,
      };
      cur.attemptsUsed += 1;
      if (s.status === "IN_PROGRESS" && new Date(s.expires_at).getTime() > Date.now()) {
        cur.activeSessionId = s.id;
      } else if (s.status !== "IN_PROGRESS" && !cur.latestCompletedSessionId) {
        cur.latestCompletedSessionId = s.id;
        const ex = examById.get(s.exam_id);
        if (ex) {
          const check = canStudentViewResultScore({
            resultPolicy: ex.result_policy,
            gradingStatus: s.grading_status || "AUTO_GRADED",
            isPublished: s.is_published !== undefined ? toBool(s.is_published) : true,
            examEndAt: ex.exam_end_at,
            examStatus: computeEffectiveExamStatus(ex),
          });
          cur.canViewResult = check.allowed;
        }
      }
      sessionMap.set(s.exam_id, cur);
    }
  }

  const examTypes = Array.from(
    new Set(examRows.map((e) => e.exam_type).filter((t) => Boolean(t && t.trim())))
  ).sort((a, b) => a.localeCompare(b, "vi"));

  let items = examRows.map((e) => {
    const effectiveStatus = computeEffectiveExamStatus(e);
    const sInfo = sessionMap.get(e.id);
    const hasParticipated = (sInfo?.attemptsUsed ?? 0) > 0;
    return {
      id: e.id,
      title: e.title,
      slug: e.slug,
      subjectId: e.subject_id,
      subjectName: subject.name,
      grade: e.grade,
      examType: e.exam_type,
      description: e.description,
      durationMinutes: Number(e.duration_minutes),
      totalPoints: Number(e.total_points),
      attemptLimit: Number(e.attempt_limit),
      accessMode: e.access_mode,
      examStartAt: e.exam_start_at,
      examEndAt: e.exam_end_at,
      effectiveStatus,
      questionCount: Number(e.question_count ?? 0),
      attemptsUsed: sInfo?.attemptsUsed ?? 0,
      hasParticipated,
      activeSessionId: sInfo?.activeSessionId ?? null,
      latestCompletedSessionId: sInfo?.latestCompletedSessionId ?? null,
      canViewResult: sInfo?.canViewResult ?? false,
    };
  });

  if (gradeFilter) {
    items = items.filter((i) => i.grade === gradeFilter);
  }
  if (typeFilter) {
    items = items.filter((i) => i.examType === typeFilter);
  }

  const counts = {
    ALL: items.length,
    OPEN: items.filter((i) => i.effectiveStatus === "OPEN").length,
    SCHEDULED: items.filter((i) => i.effectiveStatus === "SCHEDULED").length,
    ENDED: items.filter((i) => i.effectiveStatus === "ENDED" || i.effectiveStatus === "CLOSED").length,
    PARTICIPATED: items.filter((i) => i.hasParticipated).length,
    NOT_PARTICIPATED: items.filter((i) => !i.hasParticipated).length,
  };

  if (statusFilter === "OPEN") {
    items = items.filter((i) => i.effectiveStatus === "OPEN");
  } else if (statusFilter === "SCHEDULED") {
    items = items.filter((i) => i.effectiveStatus === "SCHEDULED");
  } else if (statusFilter === "ENDED") {
    items = items.filter((i) => i.effectiveStatus === "ENDED" || i.effectiveStatus === "CLOSED");
  } else if (statusFilter === "PARTICIPATED") {
    items = items.filter((i) => i.hasParticipated);
  } else if (statusFilter === "NOT_PARTICIPATED") {
    items = items.filter((i) => !i.hasParticipated);
  }

  return NextResponse.json({
    subject: {
      id: subject.id,
      name: subject.name,
      slug: subject.slug,
      icon: subject.icon,
      description: subject.description,
      questionCount: Number(questionCountRow?.c ?? 0),
    },
    exams: items,
    allSubjects: allSubjectRows.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      icon: s.icon,
      openExamCount: openBySubject.get(s.id) ?? 0,
    })),
    counts,
    examTypes,
  });
}

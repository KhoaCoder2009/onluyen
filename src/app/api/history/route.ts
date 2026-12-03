import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { getOrLoad, isFreshRequest } from "@/lib/cache";
import { query, toBool } from "@/lib/db";
import { computeEffectiveExamStatus } from "@/lib/exams/lifecycle";
import { canStudentViewResultScore } from "@/lib/security/sanitizer";
import type { ExamStatus, ResultPolicy } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const fresh = isFreshRequest(request);
  const rows = await getOrLoad(
    `history:${auth.user.id}`,
    15_000,
    () =>
      query<{
        session_id: string;
        exam_id: string;
        exam_title: string;
        subject_name: string;
        subject_slug: string;
        attempt_number: number;
        started_at: string;
        submitted_at: string | null;
        session_status: string;
        result_policy: ResultPolicy;
        exam_end_at: string | null;
        exam_status: ExamStatus;
        total_score: number | null;
        max_score: number | null;
        grading_status: string | null;
        is_published: unknown;
      }>(
        `SELECT es.id AS session_id, e.id AS exam_id, e.title AS exam_title,
                s.name AS subject_name, s.slug AS subject_slug,
                es.attempt_number, es.started_at, es.submitted_at, es.status AS session_status,
                e.result_policy, e.exam_end_at, e.status AS exam_status,
                r.total_score, r.max_score, r.grading_status, r.is_published
         FROM exam_sessions es
         INNER JOIN exams e ON e.id = es.exam_id
         INNER JOIN subjects s ON s.id = e.subject_id
         LEFT JOIN results r ON r.session_id = es.id
         WHERE es.student_id = $1
         ORDER BY es.started_at DESC`,
        [auth.user.id]
      ),
    fresh
  );

  const history = rows.map((r) => {
    const canView =
      r.total_score !== null &&
      canStudentViewResultScore({
        resultPolicy: r.result_policy,
        gradingStatus: r.grading_status || "AUTO_GRADED",
        isPublished: r.is_published !== undefined ? toBool(r.is_published) : true,
        examEndAt: r.exam_end_at,
        examStatus: computeEffectiveExamStatus({
          status: r.exam_status,
          exam_start_at: null,
          exam_end_at: r.exam_end_at,
        }),
      }).allowed;

    return {
      sessionId: r.session_id,
      examId: r.exam_id,
      examTitle: r.exam_title,
      subjectName: r.subject_name,
      subjectSlug: r.subject_slug,
      attemptNumber: r.attempt_number,
      startedAt: r.started_at,
      submittedAt: r.submitted_at,
      sessionStatus: r.session_status,
      gradingStatus: r.grading_status,
      totalScore: canView ? Number(r.total_score) : null,
      maxScore: canView ? Number(r.max_score) : null,
      canViewResult: canView,
    };
  });

  return NextResponse.json({ history });
}

import { NextResponse } from "next/server";
import { getOrLoad, isFreshRequest } from "@/lib/cache";
import { query } from "@/lib/db";
import { computeEffectiveExamStatus } from "@/lib/exams/lifecycle";
import type { ExamStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const fresh = isFreshRequest(request);
  const [subjects, exams, qCountRows] = await getOrLoad(
    "subjects:raw",
    15_000,
    async () =>
      Promise.all([
        query<{
          id: string;
          name: string;
          slug: string;
          icon: string;
          description: string;
          sort_order: number;
        }>(
          `SELECT id, name, slug, icon, description, sort_order
           FROM subjects
           WHERE is_active = $1
           ORDER BY sort_order ASC, name ASC`,
          [true]
        ),
        query<{
          id: string;
          title: string;
          subject_id: string;
          duration_minutes: number;
          status: ExamStatus;
          exam_start_at: string | null;
          exam_end_at: string | null;
          question_count: number;
        }>(
          `SELECT e.id, e.title, e.subject_id, e.duration_minutes, e.status, e.exam_start_at, e.exam_end_at,
                  COALESCE(eqc.cnt, 0) AS question_count
           FROM exams e
           LEFT JOIN (
             SELECT exam_id, COUNT(*) AS cnt
             FROM exam_questions
             GROUP BY exam_id
           ) eqc ON eqc.exam_id = e.id
           WHERE e.status IN ('SCHEDULED', 'OPEN', 'ENDED', 'CLOSED')
           ORDER BY CASE WHEN e.status = 'OPEN' THEN 0 WHEN e.status = 'SCHEDULED' THEN 1 ELSE 2 END, e.created_at DESC`
        ),
        query<{ subject_id: string; c: number }>(
          `SELECT subject_id, COUNT(*) AS c
           FROM questions
           WHERE status = 'ACTIVE'
           GROUP BY subject_id`
        ),
      ]),
    fresh
  );

  const questionCounts = new Map<string, number>();
  for (const row of qCountRows) {
    questionCounts.set(row.subject_id, Number(row.c ?? 0));
  }

  const openCounts = new Map<string, number>();
  const scheduledCounts = new Map<string, number>();
  const totalExamCounts = new Map<string, number>();
  const firstOpen = new Map<
    string,
    {
      id: string;
      title: string;
      durationMinutes: number;
      questionCount: number;
      effectiveStatus: ExamStatus;
    }
  >();
  const firstScheduled = new Map<
    string,
    {
      id: string;
      title: string;
      durationMinutes: number;
      questionCount: number;
      effectiveStatus: ExamStatus;
    }
  >();

  for (const e of exams) {
    totalExamCounts.set(e.subject_id, (totalExamCounts.get(e.subject_id) ?? 0) + 1);
    const eff = computeEffectiveExamStatus(e);
    if (eff === "OPEN") {
      openCounts.set(e.subject_id, (openCounts.get(e.subject_id) ?? 0) + 1);
      if (!firstOpen.has(e.subject_id)) {
        firstOpen.set(e.subject_id, {
          id: e.id,
          title: e.title,
          durationMinutes: Number(e.duration_minutes),
          questionCount: Number(e.question_count ?? 0),
          effectiveStatus: eff,
        });
      }
    } else if (eff === "SCHEDULED") {
      scheduledCounts.set(e.subject_id, (scheduledCounts.get(e.subject_id) ?? 0) + 1);
      if (!firstScheduled.has(e.subject_id)) {
        firstScheduled.set(e.subject_id, {
          id: e.id,
          title: e.title,
          durationMinutes: Number(e.duration_minutes),
          questionCount: Number(e.question_count ?? 0),
          effectiveStatus: eff,
        });
      }
    }
  }

  return NextResponse.json({
    subjects: subjects.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      icon: s.icon,
      description: s.description,
      openExamCount: openCounts.get(s.id) ?? 0,
      scheduledExamCount: scheduledCounts.get(s.id) ?? 0,
      totalExamCount: totalExamCounts.get(s.id) ?? 0,
      questionCount: questionCounts.get(s.id) ?? 0,
      featuredExam: firstOpen.get(s.id) ?? firstScheduled.get(s.id) ?? null,
    })),
  });
}

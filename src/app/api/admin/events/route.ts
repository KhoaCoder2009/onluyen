import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { query } from "@/lib/db";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const exams = await query<{
    id: string;
    title: string;
    subject_name: string;
    grade: string;
    duration_minutes: number;
    attempt_limit: number;
    access_mode: string;
    status: string;
    exam_start_at: string | null;
    exam_end_at: string | null;
    total_sessions: number;
    in_progress_count: number;
    submitted_count: number;
  }>(
    `SELECT e.id, e.title, s.name AS subject_name, e.grade, e.duration_minutes,
            e.attempt_limit, e.access_mode, e.status, e.exam_start_at, e.exam_end_at,
            COUNT(es.id) AS total_sessions,
            SUM(CASE WHEN es.status = 'IN_PROGRESS' THEN 1 ELSE 0 END) AS in_progress_count,
            SUM(CASE WHEN es.status IN ('SUBMITTED', 'AUTO_SUBMITTED', 'EXPIRED') THEN 1 ELSE 0 END) AS submitted_count
     FROM exams e
     INNER JOIN subjects s ON s.id = e.subject_id
     LEFT JOIN exam_sessions es ON es.exam_id = e.id
     GROUP BY e.id, e.title, s.name, e.grade, e.duration_minutes, e.attempt_limit, e.access_mode, e.status, e.exam_start_at, e.exam_end_at
     ORDER BY e.updated_at DESC`
  );

  return NextResponse.json({
    events: exams.map((x) => ({
      ...x,
      total_sessions: Number(x.total_sessions ?? 0),
      in_progress_count: Number(x.in_progress_count ?? 0),
      submitted_count: Number(x.submitted_count ?? 0),
    })),
  });
}

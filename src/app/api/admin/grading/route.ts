import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { query } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "ALL";

  const where =
    status === "PENDING_MANUAL"
      ? "WHERE r.grading_status = 'PENDING_MANUAL'"
      : status === "GRADED"
        ? "WHERE r.grading_status = 'GRADED'"
        : "WHERE r.essay_count > 0";

  const rows = await query<{
    result_id: string;
    session_id: string;
    student_id: string;
    student_name: string;
    student_code: string | null;
    class_name: string | null;
    exam_title: string;
    subject_name: string;
    automatic_score: number;
    manual_score: number;
    total_score: number;
    max_score: number;
    essay_count: number;
    grading_status: string;
    submitted_at: string | null;
  }>(
    `SELECT r.id AS result_id, r.session_id, r.student_id, p.full_name AS student_name,
            p.student_code, p.class_name, e.title AS exam_title, s.name AS subject_name,
            r.automatic_score, r.manual_score, r.total_score, r.max_score,
            r.essay_count, r.grading_status, es.submitted_at
     FROM results r
     INNER JOIN exam_sessions es ON es.id = r.session_id
     INNER JOIN profiles p ON p.id = r.student_id
     INNER JOIN exams e ON e.id = r.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     ${where}
     ORDER BY CASE WHEN r.grading_status = 'PENDING_MANUAL' THEN 0 ELSE 1 END, r.created_at DESC`
  );

  return NextResponse.json({ queue: rows });
}

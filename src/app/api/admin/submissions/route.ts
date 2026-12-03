import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { query } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const examId = searchParams.get("examId");
  const gradingStatus = searchParams.get("gradingStatus");
  const q = searchParams.get("q");

  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (subjectId) {
    conditions.push(`e.subject_id = $${idx++}`);
    params.push(subjectId);
  }
  if (examId) {
    conditions.push(`es.exam_id = $${idx++}`);
    params.push(examId);
  }
  if (gradingStatus) {
    conditions.push(`r.grading_status = $${idx++}`);
    params.push(gradingStatus);
  }
  if (q) {
    conditions.push(`(LOWER(p.full_name) LIKE $${idx} OR LOWER(e.title) LIKE $${idx} OR LOWER(COALESCE(p.student_code, '')) LIKE $${idx})`);
    params.push(`%${q.toLowerCase()}%`);
    idx++;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await query<{
    session_id: string;
    student_id: string;
    student_name: string;
    student_code: string | null;
    class_name: string | null;
    exam_id: string;
    exam_title: string;
    subject_name: string;
    attempt_number: number;
    started_at: string;
    submitted_at: string | null;
    session_status: string;
    total_score: number | null;
    max_score: number | null;
    grading_status: string | null;
  }>(
    `SELECT es.id AS session_id, es.student_id, p.full_name AS student_name, p.student_code, p.class_name,
            e.id AS exam_id, e.title AS exam_title, s.name AS subject_name, es.attempt_number,
            es.started_at, es.submitted_at, es.status AS session_status,
            r.total_score, r.max_score, r.grading_status
     FROM exam_sessions es
     INNER JOIN profiles p ON p.id = es.student_id
     INNER JOIN exams e ON e.id = es.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     LEFT JOIN results r ON r.session_id = es.id
     ${where}
     ORDER BY es.started_at DESC
     LIMIT 300`,
    params
  );

  return NextResponse.json({ submissions: rows });
}

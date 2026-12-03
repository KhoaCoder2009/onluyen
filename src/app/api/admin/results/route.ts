import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, nowIso, query, toBool } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const examId = searchParams.get("examId");
  const subjectId = searchParams.get("subjectId");

  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (examId) {
    conditions.push(`r.exam_id = $${idx++}`);
    params.push(examId);
  }
  if (subjectId) {
    conditions.push(`e.subject_id = $${idx++}`);
    params.push(subjectId);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await query<{
    id: string;
    session_id: string;
    student_name: string;
    student_code: string | null;
    class_name: string | null;
    exam_title: string;
    subject_name: string;
    automatic_score: number;
    manual_score: number;
    total_score: number;
    max_score: number;
    grading_status: string;
    is_published: unknown;
    graded_at: string | null;
    created_at: string;
  }>(
    `SELECT r.*, p.full_name AS student_name, p.student_code, p.class_name,
            e.title AS exam_title, s.name AS subject_name
     FROM results r
     INNER JOIN profiles p ON p.id = r.student_id
     INNER JOIN exams e ON e.id = r.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     ${where}
     ORDER BY r.created_at DESC
     LIMIT 400`,
    params
  );

  return NextResponse.json({
    results: rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      studentName: r.student_name,
      studentCode: r.student_code,
      className: r.class_name,
      examTitle: r.exam_title,
      subjectName: r.subject_name,
      automaticScore: Number(r.automatic_score),
      manualScore: Number(r.manual_score),
      totalScore: Number(r.total_score),
      maxScore: Number(r.max_score),
      gradingStatus: r.grading_status,
      isPublished: toBool(r.is_published),
      gradedAt: r.graded_at,
      createdAt: r.created_at,
    })),
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json();
  if (body.resultId) {
    await execute(
      `UPDATE results SET is_published = $1, updated_at = $2 WHERE id = $3`,
      [Boolean(body.isPublished), nowIso(), String(body.resultId)]
    );
    return NextResponse.json({ success: true });
  }
  if (body.examId) {
    await execute(
      `UPDATE results SET is_published = $1, updated_at = $2 WHERE exam_id = $3`,
      [Boolean(body.isPublished), nowIso(), String(body.examId)]
    );
    return NextResponse.json({ success: true });
  }
  return NextResponse.json({ error: "Thiếu resultId hoặc examId." }, { status: 400 });
}

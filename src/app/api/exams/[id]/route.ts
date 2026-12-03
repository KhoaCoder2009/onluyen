import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getOrLoad, isFreshRequest } from "@/lib/cache";
import { queryOne } from "@/lib/db";
import { checkStudentExamEligibility, type ExamRow } from "@/lib/exams/lifecycle";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const fresh = isFreshRequest(request);

  const [user, exam] = await Promise.all([
    getCurrentUser(),
    getOrLoad(
      `exam_detail:${id}`,
      15_000,
      () =>
        queryOne<
          ExamRow & { subject_name: string; subject_slug: string; question_count: number }
        >(
          `SELECT e.*, s.name AS subject_name, s.slug AS subject_slug,
                  COALESCE(eqc.cnt, 0) AS question_count
           FROM exams e
           INNER JOIN subjects s ON s.id = e.subject_id
           LEFT JOIN (
             SELECT exam_id, COUNT(*) AS cnt
             FROM exam_questions
             WHERE exam_id = $1
             GROUP BY exam_id
           ) eqc ON eqc.exam_id = e.id
           WHERE e.id = $1`,
          [id]
        ),
      fresh
    ),
  ]);

  if (!exam || (exam.status === "DRAFT" && user?.role !== "ADMIN")) {
    return NextResponse.json({ error: "Không tìm thấy đề thi." }, { status: 404 });
  }

  const eligibility = await checkStudentExamEligibility(exam, user, null);

  return NextResponse.json({
    exam: {
      id: exam.id,
      title: exam.title,
      subjectId: exam.subject_id,
      subjectName: exam.subject_name,
      subjectSlug: exam.subject_slug,
      grade: exam.grade,
      examType: exam.exam_type,
      description: exam.description,
      rules: exam.rules,
      durationMinutes: Number(exam.duration_minutes),
      totalPoints: Number(exam.total_points),
      attemptLimit: Number(exam.attempt_limit),
      resultPolicy: exam.result_policy,
      answerReviewPolicy: exam.answer_review_policy,
      lateJoinPolicy: exam.late_join_policy,
      accessMode: exam.access_mode,
      examStartAt: exam.exam_start_at,
      examEndAt: exam.exam_end_at,
      questionCount: Number(exam.question_count ?? 0),
    },
    eligibility,
  });
}

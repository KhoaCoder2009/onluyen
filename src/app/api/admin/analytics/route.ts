import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { query } from "@/lib/db";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const subjectAgg = await query<{
    subject_name: string;
    exam_count: number;
    attempt_count: number;
    avg_percent: number | null;
    pass_count: number;
    graded_count: number;
  }>(
    `SELECT s.name AS subject_name,
            COUNT(DISTINCT e.id) AS exam_count,
            COUNT(DISTINCT es.id) AS attempt_count,
            AVG(CASE WHEN r.max_score > 0 THEN (r.total_score / r.max_score) * 10 ELSE NULL END) AS avg_percent,
            SUM(CASE WHEN r.max_score > 0 AND (r.total_score / r.max_score) >= 0.5 THEN 1 ELSE 0 END) AS pass_count,
            COUNT(r.id) AS graded_count
     FROM subjects s
     LEFT JOIN exams e ON e.subject_id = s.id
     LEFT JOIN exam_sessions es ON es.exam_id = e.id
     LEFT JOIN results r ON r.session_id = es.id
     GROUP BY s.id, s.name, s.sort_order
     ORDER BY s.sort_order ASC`
  );

  const scoreRows = await query<{
    total_score: number;
    max_score: number;
    subject_name: string;
    created_at: string;
  }>(
    `SELECT r.total_score, r.max_score, s.name AS subject_name, r.created_at
     FROM results r
     INNER JOIN exams e ON e.id = r.exam_id
     INNER JOIN subjects s ON s.id = e.subject_id
     WHERE r.max_score > 0`
  );

  const distribution = [
    { range: "0–2", count: 0 },
    { range: "2–4", count: 0 },
    { range: "4–5", count: 0 },
    { range: "5–6.5", count: 0 },
    { range: "6.5–8", count: 0 },
    { range: "8–10", count: 0 },
  ];

  for (const r of scoreRows) {
    const score10 = (Number(r.total_score) / Number(r.max_score)) * 10;
    if (score10 < 2) distribution[0].count++;
    else if (score10 < 4) distribution[1].count++;
    else if (score10 < 5) distribution[2].count++;
    else if (score10 < 6.5) distribution[3].count++;
    else if (score10 < 8) distribution[4].count++;
    else distribution[5].count++;
  }

  return NextResponse.json({
    subjects: subjectAgg.map((x) => ({
      subjectName: x.subject_name,
      examCount: Number(x.exam_count ?? 0),
      attemptCount: Number(x.attempt_count ?? 0),
      avgScore10: x.avg_percent !== null ? Number(Number(x.avg_percent).toFixed(2)) : 0,
      passRate:
        Number(x.graded_count ?? 0) > 0
          ? Math.round((Number(x.pass_count ?? 0) / Number(x.graded_count)) * 100)
          : 0,
    })),
    distribution,
  });
}

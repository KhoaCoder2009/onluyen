import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { query, queryOne, toBool } from "@/lib/db";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const [
      studentsRow,
      subjectsRow,
      examsRow,
      questionsRow,
      openExamsRow,
      completedRow,
      inProgressRow,
      pendingGradingRow,
    ] = await Promise.all([
      queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM profiles WHERE role = 'STUDENT'`),
      queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM subjects WHERE is_active = $1`, [true]),
      queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM exams`),
      queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM questions WHERE status != 'ARCHIVED'`),
      queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM exams WHERE status = 'OPEN'`),
      queryOne<{ c: number }>(
        `SELECT COUNT(*) AS c FROM exam_sessions WHERE status IN ('SUBMITTED', 'AUTO_SUBMITTED', 'EXPIRED')`
      ),
      queryOne<{ c: number }>(
        `SELECT COUNT(*) AS c FROM exam_sessions WHERE status = 'IN_PROGRESS' AND expires_at > $1`,
        [new Date().toISOString()]
      ),
      queryOne<{ c: number }>(
        `SELECT COUNT(*) AS c FROM results WHERE grading_status = 'PENDING_MANUAL'`
      ),
    ]);

    // Real attempt rows for charts (last 14 days)
    const fourteenDaysAgo = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000).toISOString();
    const recentSessions = await query<{
      started_at: string;
      student_id: string;
      subject_name: string;
    }>(
      `SELECT es.started_at, es.student_id, sub.name AS subject_name
       FROM exam_sessions es
       INNER JOIN exams e ON e.id = es.exam_id
       INNER JOIN subjects sub ON sub.id = e.subject_id
       WHERE es.started_at >= $1`,
      [fourteenDaysAgo]
    );

    const dayBuckets = new Map<string, { attempts: number; students: Set<string> }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayBuckets.set(key, { attempts: 0, students: new Set() });
    }
    for (const s of recentSessions) {
      const key = new Date(s.started_at).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(key);
      if (bucket) {
        bucket.attempts += 1;
        bucket.students.add(s.student_id);
      }
    }

    const dailyAttempts = Array.from(dayBuckets.entries()).map(([date, v]) => ({
      date: date.slice(5),
      attempts: v.attempts,
      participants: v.students.size,
    }));

    // All subjects attempts
    const subjectStats = await query<{ name: string; attempts: number }>(
      `SELECT sub.name, COUNT(es.id) AS attempts
       FROM subjects sub
       LEFT JOIN exams e ON e.subject_id = sub.id
       LEFT JOIN exam_sessions es ON es.exam_id = e.id
       WHERE sub.is_active = $1
       GROUP BY sub.id, sub.name, sub.sort_order
       ORDER BY sub.sort_order ASC`,
      [true]
    );

    // Score distribution normalized to 10-point scale
    const resultRows = await query<{ total_score: number; max_score: number }>(
      `SELECT total_score, max_score FROM results WHERE max_score > 0`
    );

    const scoreBuckets = [
      { range: "0 - 2", count: 0 },
      { range: "2 - 4", count: 0 },
      { range: "4 - 6", count: 0 },
      { range: "6 - 8", count: 0 },
      { range: "8 - 10", count: 0 },
    ];
    for (const r of resultRows) {
      const norm = (Number(r.total_score) / Number(r.max_score)) * 10;
      if (norm < 2) scoreBuckets[0].count++;
      else if (norm < 4) scoreBuckets[1].count++;
      else if (norm < 6) scoreBuckets[2].count++;
      else if (norm < 8) scoreBuckets[3].count++;
      else scoreBuckets[4].count++;
    }

    const recentSubmissions = await query<{
      session_id: string;
      student_name: string;
      exam_title: string;
      subject_name: string;
      total_score: number;
      max_score: number;
      grading_status: string;
      submitted_at: string;
    }>(
      `SELECT r.session_id, p.full_name AS student_name, e.title AS exam_title,
              sub.name AS subject_name, r.total_score, r.max_score, r.grading_status, es.submitted_at
       FROM results r
       INNER JOIN exam_sessions es ON es.id = r.session_id
       INNER JOIN profiles p ON p.id = r.student_id
       INNER JOIN exams e ON e.id = r.exam_id
       INNER JOIN subjects sub ON sub.id = e.subject_id
       ORDER BY r.created_at DESC
       LIMIT 6`
    );

    const activeExams = await query<{
      id: string;
      title: string;
      subject_name: string;
      status: string;
      attempt_count: number;
      in_progress_count: number;
    }>(
      `SELECT e.id, e.title, sub.name AS subject_name, e.status,
              COUNT(es.id) AS attempt_count,
              SUM(CASE WHEN es.status = 'IN_PROGRESS' THEN 1 ELSE 0 END) AS in_progress_count
       FROM exams e
       INNER JOIN subjects sub ON sub.id = e.subject_id
       LEFT JOIN exam_sessions es ON es.exam_id = e.id
       WHERE e.status IN ('OPEN', 'SCHEDULED')
       GROUP BY e.id, e.title, sub.name, e.status
       ORDER BY e.created_at DESC
       LIMIT 5`
    );

    return NextResponse.json({
      kpis: {
        totalStudents: Number(studentsRow?.c ?? 0),
        totalSubjects: Number(subjectsRow?.c ?? 0),
        totalExams: Number(examsRow?.c ?? 0),
        totalQuestions: Number(questionsRow?.c ?? 0),
        openExams: Number(openExamsRow?.c ?? 0),
        completedSessions: Number(completedRow?.c ?? 0),
        inProgressSessions: Number(inProgressRow?.c ?? 0),
        pendingGrading: Number(pendingGradingRow?.c ?? 0),
      },
      charts: {
        dailyAttempts,
        subjectAttempts: subjectStats.map((s) => ({
          subject: s.name,
          attempts: Number(s.attempts ?? 0),
        })),
        scoreDistribution: scoreBuckets,
      },
      recentSubmissions,
      activeExams: activeExams.map((x) => ({
        ...x,
        attempt_count: Number(x.attempt_count ?? 0),
        in_progress_count: Number(x.in_progress_count ?? 0),
        isOpen: toBool(x.status === "OPEN"),
      })),
    });
  } catch (err) {
    console.error("GET /api/admin/dashboard error:", err);
    return NextResponse.json({ error: "Không thể tải dữ liệu bảng điều khiển." }, { status: 500 });
  }
}

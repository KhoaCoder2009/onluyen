import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { parseJson, query } from "@/lib/db";
import { buildSpreadsheetBuffer } from "@/lib/import-export/reports";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") || "xlsx").toLowerCase() === "csv" ? "csv" : "xlsx";
  const subjectId = searchParams.get("subjectId");

  const rows = await query<{
    id: string;
    subject_slug: string;
    grade: string;
    chapter: string;
    topic: string;
    question_type: string;
    difficulty: string;
    content: string;
    options: string | null;
    correct_answer: string | null;
    default_points: number;
    explanation: string | null;
  }>(
    `SELECT q.id, s.slug AS subject_slug, q.grade, q.chapter, q.topic, q.question_type,
            q.difficulty, q.content, q.options, q.correct_answer, q.default_points, q.explanation
     FROM questions q
     INNER JOIN subjects s ON s.id = q.subject_id
     WHERE q.status != 'ARCHIVED' ${subjectId ? "AND q.subject_id = $1" : ""}
     ORDER BY s.sort_order ASC, q.created_at DESC`,
    subjectId ? [subjectId] : []
  );

  const mapped = rows.map((r) => {
    const opts = parseJson<unknown>(r.options, null);
    const arr = Array.isArray(opts) ? opts : [];
    return {
      subject_slug: r.subject_slug,
      grade: r.grade,
      chapter: r.chapter,
      topic: r.topic,
      question_type: r.question_type,
      difficulty: r.difficulty,
      content: r.content,
      option_a: arr[0]?.text ?? "",
      option_b: arr[1]?.text ?? "",
      option_c: arr[2]?.text ?? "",
      option_d: arr[3]?.text ?? "",
      correct_answer:
        typeof parseJson(r.correct_answer, null) === "string"
          ? parseJson(r.correct_answer, "")
          : r.correct_answer ?? "",
      points: r.default_points,
      explanation: r.explanation ?? "",
    };
  });

  const buffer = buildSpreadsheetBuffer(mapped, "NganHangCauHoi", format);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        format === "csv"
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="examhub-questions-export.${format}"`,
    },
  });
}

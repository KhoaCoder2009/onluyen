import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, newId, nowIso, query } from "@/lib/db";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  subjectId: z.string().min(1),
  grade: z.string().trim().default("12"),
  description: z.string().trim().max(400).default(""),
});

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");

  const rows = await query<{
    id: string;
    name: string;
    subject_id: string;
    subject_name: string;
    grade: string | null;
    description: string;
    question_count: number;
    created_at: string;
  }>(
    `SELECT qb.id, qb.name, qb.subject_id, s.name AS subject_name, qb.grade, qb.description, qb.created_at,
            (SELECT COUNT(*) FROM questions q WHERE q.question_bank_id = qb.id AND q.status != 'ARCHIVED') AS question_count
     FROM question_banks qb
     INNER JOIN subjects s ON s.id = qb.subject_id
     ${subjectId ? "WHERE qb.subject_id = $1" : ""}
     ORDER BY s.sort_order ASC, qb.name ASC`,
    subjectId ? [subjectId] : []
  );

  return NextResponse.json({
    banks: rows.map((r) => ({
      id: r.id,
      name: r.name,
      subjectId: r.subject_id,
      subjectName: r.subject_name,
      grade: r.grade,
      description: r.description,
      questionCount: Number(r.question_count ?? 0),
      createdAt: r.created_at,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Dữ liệu ngân hàng câu hỏi không hợp lệ." },
      { status: 400 }
    );
  }

  const id = newId();
  const now = nowIso();
  await execute(
    `INSERT INTO question_banks (id, name, subject_id, grade, description, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, parsed.data.name, parsed.data.subjectId, parsed.data.grade, parsed.data.description, auth.user.id, now, now]
  );

  return NextResponse.json({ id, ...parsed.data }, { status: 201 });
}

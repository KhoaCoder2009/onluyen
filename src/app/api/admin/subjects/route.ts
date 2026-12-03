import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, newId, nowIso, query, queryOne, toBool } from "@/lib/db";
import { slugifyVietnamese } from "@/lib/utils";
import { logAuditEvent } from "@/lib/audit";

const createSubjectSchema = z.object({
  name: z.string().trim().min(2, "Tên môn học tối thiểu 2 ký tự.").max(80),
  slug: z.string().trim().optional(),
  icon: z.string().trim().default("book"),
  description: z.string().trim().max(400).default(""),
  sortOrder: z.number().int().min(0).default(10),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const rows = await query<{
    id: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    sort_order: number;
    is_active: unknown;
    question_count: number;
    exam_count: number;
  }>(
    `SELECT sub.id, sub.name, sub.slug, sub.icon, sub.description, sub.sort_order, sub.is_active,
            (SELECT COUNT(*) FROM questions q WHERE q.subject_id = sub.id AND q.status != 'ARCHIVED') AS question_count,
            (SELECT COUNT(*) FROM exams e WHERE e.subject_id = sub.id) AS exam_count
     FROM subjects sub
     ORDER BY sub.sort_order ASC, sub.name ASC`
  );

  return NextResponse.json({
    subjects: rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      icon: r.icon,
      description: r.description,
      sortOrder: Number(r.sort_order),
      isActive: toBool(r.is_active),
      questionCount: Number(r.question_count ?? 0),
      examCount: Number(r.exam_count ?? 0),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createSubjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu môn học không hợp lệ." },
        { status: 400 }
      );
    }

    const { name, icon, description, sortOrder, isActive } = parsed.data;
    const slug = slugifyVietnamese(parsed.data.slug || name);
    if (!slug) {
      return NextResponse.json({ error: "Slug môn học không hợp lệ." }, { status: 400 });
    }

    const dup = await queryOne<{ id: string }>(`SELECT id FROM subjects WHERE slug = $1`, [slug]);
    if (dup) {
      return NextResponse.json({ error: "Slug môn học đã tồn tại." }, { status: 409 });
    }

    const id = newId();
    const now = nowIso();
    await execute(
      `INSERT INTO subjects (id, name, slug, icon, description, sort_order, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, name, slug, icon, description, sortOrder, isActive, now, now]
    );

    await logAuditEvent({
      actorId: auth.user.id,
      action: "SUBJECT_CREATED",
      entityType: "subject",
      entityId: id,
      metadata: { name, slug },
    });

    return NextResponse.json({ id, name, slug, icon, description, sortOrder, isActive }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/subjects error:", err);
    return NextResponse.json({ error: "Không thể tạo môn học." }, { status: 500 });
  }
}

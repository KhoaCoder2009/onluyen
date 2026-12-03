import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { newId, nowIso, toJsonParam, withTransaction } from "@/lib/db";
import { parseAndValidateQuestionRows } from "@/lib/import-export/questions";
import { logAuditEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const rawRows = Array.isArray(body?.rows) ? body.rows : [];
    const questionBankId: string | null = body?.questionBankId || null;

    if (rawRows.length === 0) {
      return NextResponse.json({ error: "Không có dòng dữ liệu nào để nhập." }, { status: 400 });
    }

    // Re-validate strictly on server before transaction
    const validated = await parseAndValidateQuestionRows(rawRows);
    const invalidRows = validated.filter((r) => r.errors.length > 0);
    if (invalidRows.length > 0) {
      return NextResponse.json(
        {
          error: `Còn ${invalidRows.length} dòng bị lỗi. Giao dịch nhập bị từ chối toàn phần để đảm bảo dữ liệu nhất quán.`,
          rows: validated,
        },
        { status: 400 }
      );
    }

    const now = nowIso();
    const insertedIds: string[] = [];

    // Transactional atomic import: either ALL rows succeed or NONE are saved
    await withTransaction(async (tx) => {
      for (const item of validated) {
        if (!item.subjectId) {
          throw new Error(`Dòng ${item.rowNumber}: thiếu môn học hợp lệ.`);
        }
        const id = newId();
        await tx.execute(
          `INSERT INTO questions
           (id, subject_id, question_bank_id, grade, chapter, topic, question_type, difficulty,
            content, media, code_snippet, options, correct_answer, grading_config, explanation,
            default_points, status, created_by, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, '[]', NULL, $10, $11, $12, $13, $14, 'ACTIVE', $15, $16, $17)`,
          [
            id,
            item.subjectId,
            questionBankId,
            item.grade,
            item.chapter,
            item.topic,
            item.questionType,
            item.difficulty,
            item.content,
            toJsonParam(item.options),
            toJsonParam(item.correctAnswer),
            toJsonParam(item.gradingConfig),
            item.explanation,
            item.defaultPoints,
            auth.user.id,
            now,
            now,
          ]
        );
        insertedIds.push(id);
      }
    });

    await logAuditEvent({
      actorId: auth.user.id,
      action: "QUESTIONS_BULK_IMPORTED",
      entityType: "question",
      metadata: { count: insertedIds.length },
    });

    return NextResponse.json({
      importedCount: insertedIds.length,
      message: `Đã nhập thành công ${insertedIds.length} câu hỏi vào ngân hàng.`,
    });
  } catch (err) {
    console.error("POST /api/admin/questions/import/commit error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Nhập dữ liệu thất bại; giao dịch đã hoàn tác." },
      { status: 500 }
    );
  }
}

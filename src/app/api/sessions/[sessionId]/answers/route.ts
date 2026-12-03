import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/guards";
import { newId, nowIso, toJsonParam, withTransaction } from "@/lib/db";
import { submitExamSession } from "@/lib/exams/lifecycle";

const schema = z.object({
  questionId: z.string().min(1),
  answerData: z.any().nullable(),
  isMarked: z.boolean().default(false),
  clientSeq: z.number().int().min(0).default(0),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { sessionId } = await context.params;
  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu câu trả lời không hợp lệ." }, { status: 400 });
  }

  const d = parsed.data;
  try {
    const result = await withTransaction(async (tx) => {
      const session = await tx.queryOne<{
        id: string;
        student_id: string;
        status: string;
        expires_at: string;
      }>(`SELECT id, student_id, status, expires_at FROM exam_sessions WHERE id = $1`, [sessionId]);

      if (!session) {
        return { error: "Không tìm thấy phiên làm bài.", status: 404 as const };
      }
      if (session.student_id !== auth.user.id) {
        return { error: "Bạn không có quyền sửa bài làm này.", status: 403 as const };
      }
      if (session.status !== "IN_PROGRESS") {
        return { error: "Bài thi đã được nộp hoặc đã khóa, không thể sửa đáp án.", status: 409 as const };
      }
      if (Date.now() > new Date(session.expires_at).getTime() + 2000) {
        return { error: "EXPIRED", status: 409 as const };
      }

      const existing = await tx.queryOne<{ id: string; client_seq: number }>(
        `SELECT id, client_seq FROM answers WHERE session_id = $1 AND question_id = $2`,
        [sessionId, d.questionId]
      );

      const now = nowIso();
      // Monotonic sequence check: never overwrite newer answer with out-of-order older request
      if (existing && d.clientSeq < Number(existing.client_seq)) {
        return {
          ignoredStale: true,
          savedAt: now,
          clientSeq: Number(existing.client_seq),
          status: 200 as const,
        };
      }

      if (existing) {
        await tx.execute(
          `UPDATE answers
           SET answer_data = $1, is_marked = $2, client_seq = $3, saved_at = $4, updated_at = $5
           WHERE id = $6`,
          [toJsonParam(d.answerData), d.isMarked, d.clientSeq, now, now, existing.id]
        );
      } else {
        await tx.execute(
          `INSERT INTO answers (id, session_id, question_id, answer_data, is_marked, client_seq, saved_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [newId(), sessionId, d.questionId, toJsonParam(d.answerData), d.isMarked, d.clientSeq, now, now]
        );
      }

      await tx.execute(
        `UPDATE exam_sessions SET last_heartbeat_at = $1 WHERE id = $2`,
        [now, sessionId]
      );

      return {
        ignoredStale: false,
        savedAt: now,
        clientSeq: d.clientSeq,
        status: 200 as const,
      };
    });

    if ("error" in result) {
      if (result.error === "EXPIRED") {
        await submitExamSession({ sessionId, trigger: "AUTO" });
        return NextResponse.json(
          { error: "Đã hết thời gian làm bài, hệ thống đã tự động nộp bài." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("PUT /api/sessions/[sessionId]/answers error:", err);
    return NextResponse.json({ error: "Không thể lưu đáp án." }, { status: 500 });
  }
}

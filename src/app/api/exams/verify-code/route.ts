import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { queryOne, toBool } from "@/lib/db";
import { hashAccessCode } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const ip = getClientIp(request);
  const rl = checkRateLimit(`accesscode:${ip}:${auth.user.id}`, 15, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn đã thử quá nhiều mã. Vui lòng chờ ${rl.retryAfterSeconds} giây.` },
      { status: 429 }
    );
  }

  const body = await request.json();
  const code = String(body?.code || "").trim();
  if (!code) {
    return NextResponse.json({ error: "Vui lòng nhập mã dự thi." }, { status: 400 });
  }

  const codeHash = hashAccessCode(code);
  const row = await queryOne<{
    id: string;
    exam_id: string;
    exam_title: string;
    expires_at: string | null;
    max_uses: number | null;
    current_uses: number;
    is_active: unknown;
  }>(
    `SELECT c.id, c.exam_id, e.title AS exam_title, c.expires_at, c.max_uses, c.current_uses, c.is_active
     FROM exam_access_codes c
     INNER JOIN exams e ON e.id = c.exam_id
     WHERE c.code_hash = $1`,
    [codeHash]
  );

  if (!row || !toBool(row.is_active)) {
    return NextResponse.json(
      { error: "Mã dự thi không hợp lệ hoặc đã bị vô hiệu hóa." },
      { status: 404 }
    );
  }
  if (row.expires_at && Date.now() > new Date(row.expires_at).getTime()) {
    return NextResponse.json({ error: "Mã dự thi đã hết hạn." }, { status: 410 });
  }
  if (row.max_uses !== null && row.current_uses >= row.max_uses) {
    return NextResponse.json({ error: "Mã dự thi đã hết lượt sử dụng." }, { status: 410 });
  }

  // Strictly return ONLY examId and title — never questions, answers, or internal metadata
  return NextResponse.json({
    examId: row.exam_id,
    title: row.exam_title,
  });
}

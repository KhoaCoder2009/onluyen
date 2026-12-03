import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { startOrResumeExamSession } from "@/lib/exams/lifecycle";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    const body = await request.json().catch(() => ({}));
    if (!body?.acknowledgedRules) {
      return NextResponse.json(
        { error: "Vui lòng xác nhận đã đọc quy định kỳ thi trước khi bắt đầu." },
        { status: 400 }
      );
    }

    const result = await startOrResumeExamSession({
      examId: id,
      user: auth.user,
      accessCode: body?.accessCode ?? null,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể bắt đầu phiên thi." },
      { status: 403 }
    );
  }
}

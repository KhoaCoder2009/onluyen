import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { selectQuestionsForAutoExam } from "@/lib/exams/auto-generator";

const schema = z.object({
  subjectId: z.string().min(1),
  grade: z.string().optional(),
  chapters: z.array(z.string()).optional(),
  questionTypes: z.array(z.any()).optional(),
  totalQuestions: z.number().int().positive(),
  totalPoints: z.number().positive().default(10),
  distribution: z.object({
    RECOGNITION: z.number().min(0),
    COMPREHENSION: z.number().min(0),
    APPLICATION: z.number().min(0),
    HIGH_APPLICATION: z.number().min(0),
  }),
  isPercentage: z.boolean().default(true),
});

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Cấu hình sinh đề tự động không hợp lệ." }, { status: 400 });
  }

  try {
    const result = await selectQuestionsForAutoExam(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Ngân hàng câu hỏi không đủ." },
      { status: 400 }
    );
  }
}

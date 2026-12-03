import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { buildQuestionTemplateBuffer } from "@/lib/import-export/questions";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const fmt = (searchParams.get("format") || "xlsx").toLowerCase();
  const format: "xlsx" | "csv" | "json" =
    fmt === "csv" ? "csv" : fmt === "json" ? "json" : "xlsx";

  const buffer = buildQuestionTemplateBuffer(format);
  const mime =
    format === "json"
      ? "application/json; charset=utf-8"
      : format === "csv"
        ? "text/csv; charset=utf-8"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="examhub-question-template.${format}"`,
    },
  });
}

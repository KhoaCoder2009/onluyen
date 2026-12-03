import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { parseAndValidateQuestionRows, parseQuestionFileBuffer } from "@/lib/import-export/questions";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const contentType = request.headers.get("content-type") || "";
    let parsedRows;

    if (contentType.includes("application/json")) {
      const body = await request.json();
      const rows = Array.isArray(body?.rows) ? body.rows : [];
      parsedRows = await parseAndValidateQuestionRows(rows);
    } else {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Vui lòng chọn tệp CSV, XLSX hoặc JSON." }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      parsedRows = await parseQuestionFileBuffer(buffer, file.name);
    }

    const validCount = parsedRows.filter((r) => r.errors.length === 0).length;
    const errorCount = parsedRows.length - validCount;

    return NextResponse.json({
      rows: parsedRows,
      summary: {
        total: parsedRows.length,
        validCount,
        errorCount,
      },
    });
  } catch (err) {
    console.error("POST /api/admin/questions/import/preview error:", err);
    return NextResponse.json(
      { error: "Không thể đọc tệp câu hỏi. Kiểm tra định dạng XLSX, CSV hoặc JSON." },
      { status: 400 }
    );
  }
}

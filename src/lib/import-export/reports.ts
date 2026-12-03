import * as XLSX from "xlsx";

export function buildSpreadsheetBuffer(
  rows: Record<string, unknown>[],
  sheetName: string,
  format: "xlsx" | "csv"
): Buffer {
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0 ? rows : [{ ThongBao: "Không có dữ liệu phù hợp" }]
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));

  if (format === "csv") {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return Buffer.from("\uFEFF" + csv, "utf-8");
  }

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

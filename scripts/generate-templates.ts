import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { buildQuestionTemplateBuffer } from "@/lib/import-export/questions";

function main() {
  const templatesDir = path.join(process.cwd(), "templates");
  fs.mkdirSync(templatesDir, { recursive: true });

  // 1. Official Question Import Template (.xlsx)
  const qBuffer = buildQuestionTemplateBuffer("xlsx");
  const qPath = path.join(templatesDir, "examhub-question-import-template.xlsx");
  fs.writeFileSync(qPath, qBuffer);

  // 2. Official Student Import Template (.xlsx)
  const studentRows = [
    {
      student_code: "HS2026010",
      full_name: "Lê Hoàng Nam",
      email: "hoangnam@examhub.edu.vn",
      class_name: "12A1",
      grade: "12",
      password: "Student@123456",
    },
    {
      student_code: "HS2026011",
      full_name: "Phạm Thị Thảo Vy",
      email: "thaovy@examhub.edu.vn",
      class_name: "12A2",
      grade: "12",
      password: "Student@123456",
    },
  ];
  const ws = XLSX.utils.json_to_sheet(studentRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "MauHocSinh");
  const sPath = path.join(templatesDir, "examhub-student-import-template.xlsx");
  fs.writeFileSync(sPath, Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" })));

  console.log("Generated templates:\n -", qPath, "\n -", sPath);
}

main();

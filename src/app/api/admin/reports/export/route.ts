import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { query } from "@/lib/db";
import { buildSpreadsheetBuffer } from "@/lib/import-export/reports";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "results";
  const format = (searchParams.get("format") || "xlsx").toLowerCase() === "csv" ? "csv" : "xlsx";

  let rows: Record<string, unknown>[] = [];
  let sheetName = "BaoCao";
  let fileName = `examhub-${type}.${format}`;

  if (type === "students") {
    sheetName = "DanhSachHocSinh";
    rows = await query(
      `SELECT student_code AS MaHS, full_name AS HoTen, email AS Email,
              class_name AS Lop, grade AS Khoi, status AS TrangThai, created_at AS NgayDangKy
       FROM profiles WHERE role = 'STUDENT' ORDER BY created_at DESC`
    );
  } else if (type === "exams") {
    sheetName = "DanhSachDeThi";
    rows = await query(
      `SELECT e.title AS TenDe, s.name AS MonThi, e.grade AS Khoi, e.duration_minutes AS ThoiGianPhut,
              e.total_points AS TongDiem, e.status AS TrangThai, e.exam_start_at AS MoDe, e.exam_end_at AS HanChot
       FROM exams e INNER JOIN subjects s ON s.id = e.subject_id ORDER BY e.created_at DESC`
    );
  } else if (type === "pending_grading") {
    sheetName = "BaiChoCham";
    rows = await query(
      `SELECT p.student_code AS MaHS, p.full_name AS HocSinh, p.class_name AS Lop,
              e.title AS DeThi, s.name AS MonThi, r.automatic_score AS DiemTuDong,
              r.max_score AS TongDiem, es.submitted_at AS ThoiDiemNop
       FROM results r
       INNER JOIN exam_sessions es ON es.id = r.session_id
       INNER JOIN profiles p ON p.id = r.student_id
       INNER JOIN exams e ON e.id = r.exam_id
       INNER JOIN subjects s ON s.id = e.subject_id
       WHERE r.grading_status = 'PENDING_MANUAL'
       ORDER BY es.submitted_at ASC`
    );
  } else if (type === "subject_stats") {
    sheetName = "ThongKeTheoMon";
    rows = await query(
      `SELECT s.name AS MonHoc, COUNT(DISTINCT e.id) AS SoDeThi, COUNT(DISTINCT es.id) AS LuotDuThi,
              ROUND(AVG(CASE WHEN r.max_score > 0 THEN (r.total_score / r.max_score) * 10 ELSE NULL END), 2) AS DiemTrungBinhHe10
       FROM subjects s
       LEFT JOIN exams e ON e.subject_id = s.id
       LEFT JOIN exam_sessions es ON es.exam_id = e.id
       LEFT JOIN results r ON r.session_id = es.id
       GROUP BY s.id, s.name, s.sort_order
       ORDER BY s.sort_order ASC`
    );
  } else {
    // results / score_sheet
    sheetName = type === "score_sheet" ? "BangDiem" : "KetQuaKyThi";
    rows = await query(
      `SELECT p.student_code AS MaHS, p.full_name AS HoTen, p.class_name AS Lop,
              s.name AS MonThi, e.title AS TenDe, r.automatic_score AS DiemTuDong,
              r.manual_score AS DiemTuLuan, r.total_score AS TongDiem, r.max_score AS DiemToiDa,
              r.correct_count AS SoCauDung, r.incorrect_count AS SoCauSai,
              r.unanswered_count AS ChuaTraLoi, r.grading_status AS TrangThaiCham, es.submitted_at AS NgayNop
       FROM results r
       INNER JOIN exam_sessions es ON es.id = r.session_id
       INNER JOIN profiles p ON p.id = r.student_id
       INNER JOIN exams e ON e.id = r.exam_id
       INNER JOIN subjects s ON s.id = e.subject_id
       ORDER BY r.created_at DESC`
    );
  }

  const buffer = buildSpreadsheetBuffer(rows, sheetName, format);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        format === "csv"
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}

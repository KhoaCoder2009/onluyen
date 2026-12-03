"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/FormFields";
import { Badge, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";

interface ParsedRow {
  rowNumber: number;
  subjectSlug: string;
  questionType: string;
  difficulty: string;
  content: string;
  errors: string[];
  raw: Record<string, string>;
}

export default function ImportQuestionsPage() {
  const router = useRouter();
  const toast = useToast();

  const [banks, setBanks] = useState<{ id: string; name: string }[]>([]);
  const [questionBankId, setQuestionBankId] = useState("");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);

  useEffect(() => {
    fetch("/api/admin/question-banks")
      .then((r) => r.json())
      .then((d) => setBanks(d.banks || []));
  }, []);

  const handleFileChange = async (file: File) => {
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/questions/import/preview", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Đọc tệp thất bại", data.error);
        return;
      }
      setRows(data.rows || []);
      toast.info(`Đã phân tích ${data.summary?.total ?? 0} dòng dữ liệu`);
    } finally {
      setLoading(false);
    }
  };

  const updateCell = (index: number, key: string, value: string) => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === index ? { ...r, raw: { ...r.raw, [key]: value } } : r
      )
    );
  };

  const revalidateEditedRows = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/questions/import/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: rows.map((r) => r.raw) }),
      });
      const data = await res.json();
      if (res.ok) {
        setRows(data.rows || []);
        toast.success("Đã kiểm tra lại dữ liệu");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    setCommitting(true);
    try {
      const res = await fetch("/api/admin/questions/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: rows.map((r) => r.raw),
          questionBankId: questionBankId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.rows) setRows(data.rows);
        toast.error("Nhập dữ liệu bị từ chối", data.error);
        return;
      }
      toast.success("Nhập câu hỏi thành công", data.message);
      router.push("/admin/questions");
    } finally {
      setCommitting(false);
    }
  };

  const errorCount = rows.filter((r) => r.errors.length > 0).length;
  const validCount = rows.length - errorCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Nhập câu hỏi hàng loạt</h1>
          <p className="mt-1 text-sm text-slate-600">
            Hỗ trợ tệp XLSX, CSV và JSON. Kiểm tra lỗi từng dòng trước khi lưu toàn phần giao dịch.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/admin/questions/template?format=xlsx">
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" /> Tải mẫu Excel
            </Button>
          </a>
          <a href="/api/admin/questions/template?format=csv">
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" /> Tải mẫu CSV
            </Button>
          </a>
          <a href="/api/admin/questions/template?format=json">
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" /> Tải mẫu JSON
            </Button>
          </a>
        </div>
      </div>

      <Card className="p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Chọn tệp tải lên (.xlsx, .csv, .json)
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm font-medium text-slate-700 hover:border-[var(--brand-primary)] hover:bg-white">
              <Upload className="h-5 w-5 text-[var(--brand-primary)]" />
              <span>{loading ? "Đang phân tích tệp..." : "Nhấn để chọn tệp dữ liệu"}</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileChange(f);
                }}
              />
            </label>
          </div>
          <Select
            label="Gắn vào Ngân hàng câu hỏi (tuỳ chọn)"
            value={questionBankId}
            onChange={(e) => setQuestionBankId(e.target.value)}
          >
            <option value="">-- Không gắn ngân hàng cụ thể --</option>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {rows.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div className="flex items-center gap-3 text-sm">
              <span className="font-semibold text-slate-900">Tổng: {rows.length} dòng</span>
              <Badge tone="success">Hợp lệ: {validCount}</Badge>
              {errorCount > 0 ? <Badge tone="danger">Còn lỗi: {errorCount}</Badge> : null}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={revalidateEditedRows} loading={loading}>
                Kiểm tra lại sau khi sửa
              </Button>
              <Button
                size="sm"
                onClick={handleCommit}
                loading={committing}
                disabled={errorCount > 0 || rows.length === 0}
              >
                Xác nhận nhập ({validCount} câu)
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-white font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Dòng</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-3 py-2.5">Môn (slug)</th>
                  <th className="px-3 py-2.5">Dạng</th>
                  <th className="px-3 py-2.5">Mức độ</th>
                  <th className="px-3 py-2.5">Nội dung (có thể sửa trực tiếp)</th>
                  <th className="px-3 py-2.5">Đáp án chuẩn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => (
                  <tr
                    key={r.rowNumber}
                    className={r.errors.length > 0 ? "bg-red-50/40" : "bg-white"}
                  >
                    <td className="px-3 py-2 font-medium tabular-nums">{r.rowNumber}</td>
                    <td className="px-3 py-2 min-w-[200px]">
                      {r.errors.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                        </span>
                      ) : (
                        <div className="space-y-0.5 text-red-700">
                          {r.errors.map((err, i) => (
                            <p key={i} className="flex items-start gap-1">
                              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                              <span>{err}</span>
                            </p>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="w-28 rounded border border-slate-200 px-2 py-1"
                        value={r.raw.subject_slug ?? r.raw.subject ?? ""}
                        onChange={(e) => updateCell(idx, "subject_slug", e.target.value)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="w-32 rounded border border-slate-200 px-2 py-1"
                        value={r.raw.question_type ?? ""}
                        onChange={(e) => updateCell(idx, "question_type", e.target.value)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="w-28 rounded border border-slate-200 px-2 py-1"
                        value={r.raw.difficulty ?? ""}
                        onChange={(e) => updateCell(idx, "difficulty", e.target.value)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="w-72 rounded border border-slate-200 px-2 py-1"
                        value={r.raw.content ?? ""}
                        onChange={(e) => updateCell(idx, "content", e.target.value)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="w-36 rounded border border-slate-200 px-2 py-1"
                        value={r.raw.correct_answer ?? ""}
                        onChange={(e) => updateCell(idx, "correct_answer", e.target.value)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

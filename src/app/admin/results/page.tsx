"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Eye, EyeOff, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";

interface ResultRow {
  id: string;
  sessionId: string;
  studentName: string;
  studentCode: string | null;
  className: string | null;
  examTitle: string;
  subjectName: string;
  automaticScore: number;
  manualScore: number;
  totalScore: number;
  maxScore: number;
  gradingStatus: string;
  isPublished: boolean;
}

export default function AdminResultsPage() {
  const toast = useToast();
  const [results, setResults] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadResults = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/results");
      const data = await res.json();
      setResults(data.results || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const togglePublish = async (r: ResultRow) => {
    const res = await fetch("/api/admin/results", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resultId: r.id, isPublished: !r.isPublished }),
    });
    if (res.ok) {
      toast.success(r.isPublished ? "Đã ẩn kết quả" : "Đã công bố kết quả cho học sinh");
      loadResults();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý Kết quả & Công bố điểm</h1>
          <p className="mt-1 text-sm text-slate-600">
            Kiểm soát trạng thái công khai bảng điểm và xuất bảng điểm tổng hợp.
          </p>
        </div>
        <a href="/api/admin/reports/export?type=score_sheet&format=xlsx">
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4" /> Xuất Bảng điểm Excel
          </Button>
        </a>
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : results.length === 0 ? (
        <EmptyState icon={<FileSpreadsheet className="h-6 w-6" />} title="Chưa có kết quả bài thi" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECE8F2] bg-[#F7F7FC] text-xs font-bold text-[#55576A] uppercase">
                <tr>
                  <th className="px-4 py-3.5">Học sinh</th>
                  <th className="px-4 py-3.5">Đề thi</th>
                  <th className="px-4 py-3.5 text-right">Tự động</th>
                  <th className="px-4 py-3.5 text-right">Tự luận</th>
                  <th className="px-4 py-3.5 text-right">Tổng điểm</th>
                  <th className="px-4 py-3.5">Công bố</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8F2]">
                {results.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F7F7FC] transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#303247]">{r.studentName}</p>
                      <p className="text-xs text-[#6E7085]">
                        {r.studentCode} • {r.className}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#303247]">{r.examTitle}</p>
                      <p className="text-xs text-[#6E7085]">{r.subjectName}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#55576A]">{r.automaticScore.toFixed(2)}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-[#55576A]">{r.manualScore.toFixed(2)}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-bold text-[#5346A8]">
                      {r.totalScore.toFixed(2)}/{r.maxScore}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={r.isPublished ? "mint" : "neutral"}>
                        {r.isPublished ? "Đã công bố" : "Đang ẩn"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => togglePublish(r)}>
                        {r.isPublished ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" /> Ẩn
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" /> Công bố
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

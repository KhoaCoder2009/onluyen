"use client";

import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, Skeleton } from "@/components/ui/Surface";

interface AnalyticsData {
  subjects: {
    subjectName: string;
    examCount: number;
    attemptCount: number;
    avgScore10: number;
    passRate: number;
  }[];
  distribution: { range: string; count: number }[];
}

const REPORT_TYPES = [
  { type: "students", label: "Danh sách học sinh" },
  { type: "exams", label: "Danh sách đề thi" },
  { type: "results", label: "Kết quả kỳ thi" },
  { type: "score_sheet", label: "Bảng điểm tổng hợp" },
  { type: "pending_grading", label: "Danh sách bài chờ chấm" },
  { type: "subject_stats", label: "Thống kê theo môn học" },
];

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-96 w-full rounded-2xl" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#303247]">Thống kê & Xuất Báo cáo</h1>
        <p className="mt-1 text-sm text-[#55576A]">
          Phân tích phổ điểm thực tế và xuất dữ liệu Excel / CSV cho toàn bộ hệ thống.
        </p>
      </div>

      {data ? (
        <div className="grid gap-6 lg:grid-cols-2 min-w-0">
          <Card className="p-5 sm:p-6 min-w-0 overflow-hidden">
            <h2 className="text-sm font-bold text-[#303247]">Điểm trung bình theo môn (thang 10)</h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.subjects}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECE8F2" />
                  <XAxis dataKey="subjectName" tick={{ fontSize: 11, fill: "#6E7085" }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: "#6E7085" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #ECE8F2",
                      boxShadow: "0 10px 25px -8px rgba(48,50,71,0.12)",
                    }}
                  />
                  <Bar dataKey="avgScore10" name="Điểm TB" fill="#8175D8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 min-w-0 overflow-hidden">
            <h2 className="text-sm font-bold text-[#303247]">Phổ điểm toàn hệ thống</h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECE8F2" />
                  <XAxis dataKey="range" tick={{ fontSize: 11, fill: "#6E7085" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6E7085" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #ECE8F2",
                      boxShadow: "0 10px 25px -8px rgba(48,50,71,0.12)",
                    }}
                  />
                  <Bar dataKey="count" name="Số bài thi" fill="#56B98C" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      ) : null}

      <Card className="p-6">
        <h2 className="text-base font-bold text-[#303247] mb-4">Trung tâm Xuất Báo cáo</h2>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {REPORT_TYPES.map((rep) => (
            <div
              key={rep.type}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC] p-4"
            >
              <p className="text-sm font-bold text-[#303247]">{rep.label}</p>
              <div className="flex gap-2">
                <a href={`/api/admin/reports/export?type=${rep.type}&format=xlsx`}>
                  <Button variant="outline" size="sm">
                    <Download className="h-3.5 w-3.5" /> Excel (.xlsx)
                  </Button>
                </a>
                <a href={`/api/admin/reports/export?type=${rep.type}&format=csv`}>
                  <Button variant="ghost" size="sm">
                    CSV
                  </Button>
                </a>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

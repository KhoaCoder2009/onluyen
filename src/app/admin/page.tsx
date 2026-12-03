"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BookOpen,
  CalendarCheck2,
  CheckSquare,
  Database,
  FileText,
  GraduationCap,
  PlayCircle,
} from "lucide-react";
import { Badge, Card, Skeleton } from "@/components/ui/Surface";
import { formatDateTimeVi } from "@/lib/utils";

interface DashboardData {
  kpis: {
    totalStudents: number;
    totalSubjects: number;
    totalExams: number;
    totalQuestions: number;
    openExams: number;
    completedSessions: number;
    inProgressSessions: number;
    pendingGrading: number;
  };
  charts: {
    dailyAttempts: { date: string; attempts: number; participants: number }[];
    subjectAttempts: { subject: string; attempts: number }[];
    scoreDistribution: { range: string; count: number }[];
  };
  recentSubmissions: {
    session_id: string;
    student_name: string;
    exam_title: string;
    subject_name: string;
    total_score: number;
    max_score: number;
    grading_status: string;
    submitted_at: string;
  }[];
  activeExams: {
    id: string;
    title: string;
    subject_name: string;
    status: string;
    attempt_count: number;
    in_progress_count: number;
  }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm font-medium text-[#9E2F5A]">Không thể tải dữ liệu bảng điều khiển.</p>;
  }

  const kpiCards = [
    { label: "Tổng số học sinh", value: data.kpis.totalStudents, icon: GraduationCap, href: "/admin/students", bg: "#E9E2FF", fg: "#5346A8" },
    { label: "Môn thi đang bật", value: data.kpis.totalSubjects, icon: BookOpen, href: "/admin/subjects", bg: "#DDEEFF", fg: "#1F5B94" },
    { label: "Tổng số đề thi", value: data.kpis.totalExams, icon: FileText, href: "/admin/exams", bg: "#DDF5E9", fg: "#1F6E4C" },
    { label: "Ngân hàng câu hỏi", value: data.kpis.totalQuestions, icon: Database, href: "/admin/questions", bg: "#FFF1C9", fg: "#83580D" },
    { label: "Kỳ thi đang mở", value: data.kpis.openExams, icon: CalendarCheck2, href: "/admin/events", bg: "#DDF5E9", fg: "#1F6E4C" },
    { label: "Bài thi đã hoàn thành", value: data.kpis.completedSessions, icon: CheckSquare, href: "/admin/submissions", bg: "#E5E8FF", fg: "#3E47A6" },
    { label: "Đang làm bài trực tuyến", value: data.kpis.inProgressSessions, icon: PlayCircle, href: "/admin/events", bg: "#FFE5D9", fg: "#9A4624" },
    { label: "Bài chờ chấm tự luận", value: data.kpis.pendingGrading, icon: Activity, href: "/admin/grading", bg: "#FFE1EC", fg: "#9E2F5A" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#303247]">
          Bảng điều khiển Quản trị
        </h1>
        <p className="mt-1 text-sm text-[#55576A]">
          Số liệu thời gian thực từ cơ sở dữ liệu hệ thống thi trực tuyến.
        </p>
      </div>

      {/* 8 Real KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} href={kpi.href}>
              <Card interactive className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#55576A]">{kpi.label}</span>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: kpi.bg, color: kpi.fg }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-bold text-[#303247] tabular-nums">
                  {kpi.value}
                </p>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2 min-w-0">
        <Card className="p-5 sm:p-6 min-w-0 overflow-hidden">
          <h2 className="text-sm font-bold text-[#303247]">
            Lượt dự thi & Học sinh tham gia (14 ngày gần nhất)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.charts.dailyAttempts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE8F2" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#6E7085" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6E7085" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #ECE8F2",
                    boxShadow: "0 10px 25px -8px rgba(48,50,71,0.12)",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="attempts"
                  name="Lượt thi"
                  stroke="#8175D8"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#8175D8" }}
                />
                <Line
                  type="monotone"
                  dataKey="participants"
                  name="Học sinh"
                  stroke="#56B98C"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#56B98C" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 sm:p-6 min-w-0 overflow-hidden">
          <h2 className="text-sm font-bold text-[#303247]">Lượt dự thi theo môn học</h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.subjectAttempts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE8F2" />
                <XAxis dataKey="subject" tick={{ fontSize: 11, fill: "#6E7085" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6E7085" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #ECE8F2",
                    boxShadow: "0 10px 25px -8px rgba(48,50,71,0.12)",
                  }}
                />
                <Bar dataKey="attempts" name="Lượt thi" fill="#8175D8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 sm:p-6 min-w-0 overflow-hidden">
          <h2 className="text-sm font-bold text-[#303247]">Phân bố điểm số (quy đổi thang 10)</h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.scoreDistribution}>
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
                <Bar dataKey="count" name="Số bài thi" fill="#5D9EE5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 sm:p-6 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#303247]">Bài nộp gần đây</h2>
            <Link href="/admin/submissions" className="text-xs font-semibold text-[#5346A8] hover:underline">
              Xem tất cả →
            </Link>
          </div>
          {data.recentSubmissions.length === 0 ? (
            <p className="mt-10 text-center text-sm text-[#6E7085]">
              Chưa có bài thi nào được nộp.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#ECE8F2]">
              {data.recentSubmissions.map((sub) => (
                <Link
                  key={sub.session_id}
                  href={`/admin/submissions?session=${sub.session_id}`}
                  className="flex items-center justify-between py-2.5 text-sm hover:bg-[#F7F7FC] rounded-xl px-2.5 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#303247]">{sub.student_name}</p>
                    <p className="truncate text-xs text-[#6E7085]">
                      {sub.subject_name} · {formatDateTimeVi(sub.submitted_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-[#303247] tabular-nums">
                      {Number(sub.total_score).toFixed(2)}/{sub.max_score}
                    </span>
                    <Badge tone={sub.grading_status === "PENDING_MANUAL" ? "butter" : "mint"}>
                      {sub.grading_status === "PENDING_MANUAL" ? "Chờ chấm" : "Đã chấm"}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

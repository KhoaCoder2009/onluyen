"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { Button } from "@/components/ui/Button";
import {
  Badge,
  EmptyState,
  Skeleton,
  Table,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/Surface";
import type { AuthUser } from "@/lib/types";
import { formatDateTimeVi } from "@/lib/utils";

interface HistoryItem {
  sessionId: string;
  examId: string;
  examTitle: string;
  subjectName: string;
  attemptNumber: number;
  startedAt: string;
  submittedAt: string | null;
  sessionStatus: string;
  gradingStatus: string | null;
  totalScore: number | null;
  maxScore: number | null;
  canViewResult: boolean;
}

export default function HistoryPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => (r.ok ? r.json() : { user: null })),
      fetch("/api/history").then((r) => (r.ok ? r.json() : { history: [] })),
    ])
      .then(([me, h]) => {
        setUser(me.user ?? null);
        setHistory(h.history || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <StudentShell user={user} pageTitle="Lịch sử làm bài">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#303247]">Lịch sử bài thi của tôi</h1>
          <p className="mt-1 text-sm text-[#55576A]">
            Theo dõi tất cả lượt làm bài, điểm số và xem lại chi tiết theo chính sách kỳ thi.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-72 w-full rounded-2xl" />
        ) : !user ? (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="Vui lòng đăng nhập để xem lịch sử thi"
            action={
              <Link href="/login">
                <Button>Đăng nhập</Button>
              </Link>
            }
          />
        ) : history.length === 0 ? (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="Bạn chưa có lượt làm bài nào"
            action={
              <Link href="/subjects">
                <Button>Chọn môn thi</Button>
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHead>
              <tr>
                <th className="px-4 py-3.5">Đề thi</th>
                <th className="px-4 py-3.5">Môn</th>
                <th className="px-4 py-3.5">Thời gian</th>
                <th className="px-4 py-3.5 text-right">Điểm số</th>
                <th className="px-4 py-3.5">Trạng thái</th>
                <th className="px-4 py-3.5 text-right">Thao tác</th>
              </tr>
            </TableHead>
            <tbody className="divide-y divide-[#ECE8F2]">
              {history.map((h) => (
                <TableRow key={h.sessionId}>
                  <TableCell>
                    <p className="font-bold text-[#303247]">{h.examTitle}</p>
                    <p className="text-xs text-[#6E7085]">Lần thi #{h.attemptNumber}</p>
                  </TableCell>
                  <TableCell>{h.subjectName}</TableCell>
                  <TableCell className="text-xs text-[#6E7085]">
                    {formatDateTimeVi(h.submittedAt || h.startedAt)}
                  </TableCell>
                  <TableCell className="text-right font-bold text-[#303247] tabular-nums">
                    {h.canViewResult && h.totalScore !== null
                      ? `${h.totalScore.toFixed(2)}/${h.maxScore}`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      tone={
                        h.sessionStatus === "IN_PROGRESS"
                          ? "sky"
                          : h.gradingStatus === "PENDING_MANUAL"
                            ? "butter"
                            : "mint"
                      }
                    >
                      {h.sessionStatus === "IN_PROGRESS"
                        ? "Đang làm bài"
                        : h.gradingStatus === "PENDING_MANUAL"
                          ? "Chờ chấm tự luận"
                          : "Hoàn thành"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {h.sessionStatus === "IN_PROGRESS" ? (
                      <Link href={`/exam/${h.sessionId}`}>
                        <Button size="sm">Vào tiếp</Button>
                      </Link>
                    ) : (
                      <Link href={`/exam/${h.sessionId}/result`}>
                        <Button variant="outline" size="sm">
                          Xem kết quả
                        </Button>
                      </Link>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </StudentShell>
  );
}

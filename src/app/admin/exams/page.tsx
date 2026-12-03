"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Edit3,
  EyeOff,
  FileText,
  Lock,
  Plus,
  Rocket,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Modal";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { EXAM_STATUS_LABELS, type ExamStatus } from "@/lib/types";
import { formatDateTimeVi } from "@/lib/utils";

interface AdminExamRow {
  id: string;
  title: string;
  subjectName: string;
  grade: string;
  examType: string;
  durationMinutes: number;
  totalPoints: number;
  status: ExamStatus;
  generationMode: string;
  questionCount: number;
  sessionCount: number;
  examEndAt: string | null;
}

export default function AdminExamsPage() {
  const toast = useToast();
  const [exams, setExams] = useState<AdminExamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<AdminExamRow | null>(null);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/exams");
      const data = await res.json();
      setExams(data.exams || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/admin/exams/${id}/duplicate`, { method: "POST" });
    if (res.ok) {
      toast.success("Đã sao chép đề thi thành bản nháp mới");
      loadExams();
    }
  };

  const handlePublish = async (id: string) => {
    const res = await fetch(`/api/admin/exams/${id}/publish`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Không thể xuất bản", Array.isArray(data.errors) ? data.errors.join(" ") : data.error);
      return;
    }
    toast.success("Đã xuất bản đề thi");
    loadExams();
  };

  const handleChangeStatus = async (id: string, status: ExamStatus) => {
    const res = await fetch(`/api/admin/exams/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(`Đã cập nhật trạng thái: ${EXAM_STATUS_LABELS[status]}`);
      loadExams();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/admin/exams/${deleteTarget.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Không thể xóa đề thi", data.error);
    } else {
      toast.success("Đã xóa đề thi");
      loadExams();
    }
    setDeleteTarget(null);
  };

  const statusTone = (st: ExamStatus) => {
    if (st === "OPEN") return "mint";
    if (st === "SCHEDULED") return "sky";
    if (st === "DRAFT") return "butter";
    if (st === "CLOSED" || st === "CANCELLED") return "pink";
    return "neutral";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#303247]">Quản lý Đề thi</h1>
          <p className="mt-1 text-sm text-[#55576A]">
            Tạo đề thủ công hoặc tự động, sao chép, xuất bản, ẩn hoặc đóng kỳ thi.
          </p>
        </div>
        <Link href="/admin/exams/create">
          <Button>
            <Plus className="h-4 w-4" /> Tạo đề thi mới
          </Button>
        </Link>
      </div>

      {loading ? (
        <Skeleton className="h-80 w-full rounded-2xl" />
      ) : exams.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="Chưa có đề thi nào"
          description="Nhấn Tạo đề thi mới để bắt đầu."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECE8F2] bg-[#F7F7FC] text-xs font-bold text-[#55576A] uppercase">
                <tr>
                  <th className="px-4 py-3.5">Đề thi</th>
                  <th className="px-4 py-3.5">Môn / Khối</th>
                  <th className="px-4 py-3.5 text-right">Câu / Phút</th>
                  <th className="px-4 py-3.5">Hạn đóng</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8F2]">
                {exams.map((ex) => (
                  <tr key={ex.id} className="hover:bg-[#F7F7FC] transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#303247]">{ex.title}</p>
                      <p className="text-xs text-[#6E7085]">
                        {ex.examType} • {ex.generationMode === "AUTO" ? "Sinh tự động" : "Thủ công"} • {ex.sessionCount} lượt thi
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="font-semibold text-[#303247]">{ex.subjectName}</p>
                      <p className="text-xs text-[#6E7085]">Khối {ex.grade}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                      {ex.questionCount} câu / {ex.durationMinutes}p
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTimeVi(ex.examEndAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge tone={statusTone(ex.status)}>{EXAM_STATUS_LABELS[ex.status]}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link href={`/admin/exams/${ex.id}/edit`}>
                          <Button variant="ghost" size="sm" title="Chỉnh sửa">
                            <Edit3 className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Button variant="ghost" size="sm" onClick={() => handleDuplicate(ex.id)} title="Sao chép">
                          <Copy className="h-4 w-4" />
                        </Button>
                        {ex.status !== "OPEN" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handlePublish(ex.id)}
                            className="text-emerald-700"
                            title="Xuất bản / Mở đề"
                          >
                            <Rocket className="h-4 w-4" />
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleChangeStatus(ex.id, "DRAFT")}
                              title="Ẩn đề về bản nháp"
                            >
                              <EyeOff className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleChangeStatus(ex.id, "CLOSED")}
                              className="text-amber-700"
                              title="Đóng kỳ thi"
                            >
                              <Lock className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(ex)}
                          className="text-red-600"
                          title="Xóa đề thi"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Xác nhận xóa đề thi"
        description={`Bạn có chắc muốn xóa "${deleteTarget?.title}"? Nếu đã có học sinh dự thi, hãy đóng kỳ thi thay vì xóa.`}
        confirmLabel="Xóa đề thi"
      />
    </div>
  );
}

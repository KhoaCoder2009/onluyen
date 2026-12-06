"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, Eye, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { formatDateTimeVi } from "@/lib/utils";

interface SubmissionRow {
  session_id: string;
  student_name: string;
  student_code: string | null;
  class_name: string | null;
  exam_title: string;
  subject_name: string;
  attempt_number: number;
  started_at: string;
  submitted_at: string | null;
  session_status: string;
  total_score: number | null;
  max_score: number | null;
  grading_status: string | null;
}

interface SubmissionDetail {
  session: {
    id: string;
    examTitle: string;
    subjectName: string;
    studentName: string;
    studentCode: string | null;
    startedAt: string;
    submittedAt: string | null;
    status: string;
  };
  result: {
    totalScore: number;
    maxScore: number;
    automaticScore: number;
    manualScore: number;
    gradingStatus: string;
  } | null;
  items: {
    questionId: string;
    orderIndex: number;
    questionType: string;
    content: string;
    points: number;
    studentAnswer: unknown;
    breakdown: { earnedScore: number; outcome: string } | null;
  }[];
  events: { id: string; event_type: string; created_at: string }[];
}

export default function AdminSubmissionsPage() {
  const toast = useToast();
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [gradingFilter, setGradingFilter] = useState("");
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [regrading, setRegrading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("q", search.trim());
      if (gradingFilter) qs.set("gradingStatus", gradingFilter);
      const res = await fetch(`/api/admin/submissions?${qs.toString()}`);
      const data = await res.json();
      setRows(data.submissions || []);
    } finally {
      setLoading(false);
    }
  }, [search, gradingFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDetail = async (sessionId: string) => {
    const res = await fetch(`/api/admin/submissions/${sessionId}`);
    if (res.ok) setDetail(await res.json());
  };

  const handleRegrade = async (sessionId: string) => {
    setRegrading(true);
    try {
      const res = await fetch(`/api/admin/submissions/${sessionId}/regrade`, { method: "POST" });
      if (res.ok) {
        toast.success("Đã chấm lại bài làm thành công");
        await openDetail(sessionId);
        loadData();
      } else {
        toast.error("Chấm lại thất bại");
      }
    } finally {
      setRegrading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/submissions/${deleteTarget.id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Đã xóa bài làm và hoàn lại 1 lượt thi cho học sinh");
        if (detail?.session.id === deleteTarget.id) {
          setDetail(null);
        }
        setDeleteTarget(null);
        await loadData();
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error("Xóa bài làm thất bại", d.error);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#303247]">Quản lý Bài làm</h1>
        <p className="mt-1 text-sm text-[#55576A]">
          Theo dõi toàn bộ lượt dự thi, xem chi tiết bài làm, sự kiện phòng thi và chấm lại điểm.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            className="sm:col-span-2"
            placeholder="Tìm theo tên học sinh, mã HS hoặc tên đề..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select value={gradingFilter} onChange={(e) => setGradingFilter(e.target.value)}>
            <option value="">Tất cả trạng thái chấm</option>
            <option value="AUTO_GRADED">Đã chấm tự động</option>
            <option value="PENDING_MANUAL">Chờ chấm tự luận</option>
            <option value="GRADED">Đã chấm đầy đủ</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : rows.length === 0 ? (
        <EmptyState icon={<ClipboardCheck className="h-6 w-6" />} title="Chưa có lượt làm bài nào" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECE8F2] bg-[#F7F7FC] text-xs font-bold text-[#55576A] uppercase">
                <tr>
                  <th className="px-4 py-3.5">Học sinh</th>
                  <th className="px-4 py-3.5">Đề thi & Môn</th>
                  <th className="px-4 py-3.5">Bắt đầu / Nộp</th>
                  <th className="px-4 py-3.5 text-right">Điểm</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8F2]">
                {rows.map((r) => (
                  <tr key={r.session_id} className="hover:bg-[#F7F7FC] transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#303247]">{r.student_name}</p>
                      <p className="text-xs text-[#6E7085]">
                        {r.student_code} • {r.class_name} (Lần {r.attempt_number})
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#303247]">{r.exam_title}</p>
                      <p className="text-xs text-[#6E7085]">{r.subject_name}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#55576A]">
                      <p>{formatDateTimeVi(r.started_at)}</p>
                      <p>{r.submitted_at ? `Nộp: ${formatDateTimeVi(r.submitted_at)}` : "Chưa nộp"}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-bold text-[#5346A8]">
                      {r.total_score !== null ? `${Number(r.total_score).toFixed(2)}/${r.max_score}` : "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={
                          r.grading_status === "PENDING_MANUAL"
                            ? "butter"
                            : r.session_status === "IN_PROGRESS"
                              ? "sky"
                              : "mint"
                        }
                      >
                        {r.grading_status || r.session_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => openDetail(r.session_id)}>
                          <Eye className="h-3.5 w-3.5" /> Xem
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[#9E2F5A] hover:bg-[#FFE1EC] hover:text-[#9E2F5A]"
                          onClick={() =>
                            setDeleteTarget({
                              id: r.session_id,
                              label: `${r.student_name} — ${r.exam_title} (Lần #${r.attempt_number})`,
                            })
                          }
                          aria-label="Xóa bài làm"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Xóa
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

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`Chi tiết bài làm — ${detail?.session.studentName}`}
        maxWidth="max-w-3xl"
        footer={
          detail ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => handleRegrade(detail.session.id)} loading={regrading}>
                  <RefreshCw className="h-4 w-4" /> Chấm lại tự động
                </Button>
                <Button
                  variant="danger"
                  onClick={() =>
                    setDeleteTarget({
                      id: detail.session.id,
                      label: `${detail.session.studentName} — ${detail.session.examTitle}`,
                    })
                  }
                >
                  <Trash2 className="h-4 w-4" /> Xóa bài làm
                </Button>
              </div>
              <Button onClick={() => setDetail(null)}>Đóng</Button>
            </div>
          ) : null
        }
      >
        {detail ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-slate-50 p-3 flex flex-wrap justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{detail.session.examTitle}</p>
                <p className="text-xs text-slate-500">{detail.session.subjectName}</p>
              </div>
              {detail.result ? (
                <div className="text-right">
                  <p className="text-lg font-bold text-[var(--brand-primary)] tabular-nums">
                    {detail.result.totalScore.toFixed(2)} / {detail.result.maxScore}
                  </p>
                  <p className="text-xs text-slate-500">
                    Tự động: {detail.result.automaticScore} • Tự luận: {detail.result.manualScore}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="space-y-2.5">
              {detail.items.map((item) => (
                <div key={item.questionId} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold">
                      Câu {item.orderIndex} ({item.questionType})
                    </span>
                    <Badge
                      tone={
                        item.breakdown?.outcome === "CORRECT"
                          ? "success"
                          : item.breakdown?.outcome === "PARTIAL"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {item.breakdown ? `${item.breakdown.earnedScore}/${item.points} điểm` : `${item.points} điểm`}
                    </Badge>
                  </div>
                  <p className="text-slate-800">{item.content}</p>
                  <p className="mt-2 text-xs font-mono-code text-slate-600 bg-slate-50 p-2 rounded">
                    Trả lời: {JSON.stringify(item.studentAnswer)}
                  </p>
                </div>
              ))}
            </div>

            {detail.events.length > 0 ? (
              <div className="border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Nhật ký sự kiện phiên thi</p>
                <div className="max-h-32 overflow-y-auto text-xs text-slate-600 space-y-1">
                  {detail.events.map((ev) => (
                    <p key={ev.id}>
                      {formatDateTimeVi(ev.created_at)} — <strong>{ev.event_type}</strong>
                    </p>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Xác nhận xóa bài làm"
        description={`Bạn có chắc muốn xóa bài làm "${deleteTarget?.label}"? Toàn bộ đáp án, điểm số và nhật ký của lượt làm này sẽ bị xóa và học sinh được hoàn lại 1 lượt thi.`}
        confirmLabel="Xóa bài làm"
      />
    </div>
  );
}

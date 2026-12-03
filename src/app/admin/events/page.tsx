"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, KeyRound, Lock, Play, RefreshCw, Shield, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { Modal } from "@/components/ui/Modal";
import { Badge, Card, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { EXAM_STATUS_LABELS, type ExamStatus } from "@/lib/types";
import { formatDateTimeVi } from "@/lib/utils";

interface EventRow {
  id: string;
  title: string;
  subject_name: string;
  grade: string;
  duration_minutes: number;
  access_mode: string;
  status: ExamStatus;
  exam_start_at: string | null;
  exam_end_at: string | null;
  total_sessions: number;
  in_progress_count: number;
  submitted_count: number;
}

interface MonitorData {
  exam: { id: string; title: string; access_mode: string };
  sessions: {
    id: string;
    student_name: string;
    student_code: string | null;
    class_name: string | null;
    started_at: string;
    expires_at: string;
    submitted_at: string | null;
    answered_count: number;
    liveState: string;
  }[];
  events: {
    id: string;
    student_name: string;
    event_type: string;
    created_at: string;
  }[];
  accessCodes: {
    id: string;
    code_hint: string;
    expires_at: string | null;
    max_uses: number | null;
    current_uses: number;
    is_active: boolean;
  }[];
  enrollments: {
    id: string;
    student_name: string | null;
    student_email: string | null;
    class_name: string | null;
  }[];
}

export default function AdminEventsPage() {
  const toast = useToast();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [monitor, setMonitor] = useState<MonitorData | null>(null);
  const [students, setStudents] = useState<{ id: string; fullName: string; studentCode: string | null }[]>([]);

  const [newCode, setNewCode] = useState("");
  const [maxUses, setMaxUses] = useState("100");
  const [enrollClass, setEnrollClass] = useState("");
  const [enrollStudentId, setEnrollStudentId] = useState("");
  const [extendExam, setExtendExam] = useState<EventRow | null>(null);
  const [extendEndAt, setExtendEndAt] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/events");
      const data = await res.json();
      setEvents(data.events || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMonitor = useCallback(async (examId: string) => {
    const res = await fetch(`/api/admin/events/${examId}/monitor`);
    if (res.ok) setMonitor(await res.json());
  }, []);

  useEffect(() => {
    loadEvents();
    fetch("/api/admin/students")
      .then((r) => r.json())
      .then((d) => setStudents(d.students || []));
  }, [loadEvents]);

  useEffect(() => {
    if (!selectedExamId) return;
    loadMonitor(selectedExamId);
    const timer = setInterval(() => loadMonitor(selectedExamId), 8000);
    return () => clearInterval(timer);
  }, [selectedExamId, loadMonitor]);

  const changeStatus = async (id: string, status: ExamStatus) => {
    const res = await fetch(`/api/admin/exams/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(`Đã chuyển trạng thái kỳ thi: ${EXAM_STATUS_LABELS[status]}`);
      loadEvents();
    }
  };

  const handleExtend = async () => {
    if (!extendExam || !extendEndAt) return;
    const res = await fetch(`/api/admin/exams/${extendExam.id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: extendExam.status, examEndAt: new Date(extendEndAt).toISOString() }),
    });
    if (res.ok) {
      toast.success("Đã gia hạn thời gian đóng kỳ thi");
      setExtendExam(null);
      loadEvents();
    }
  };

  const createAccessCode = async () => {
    if (!selectedExamId || !newCode.trim()) return;
    const res = await fetch(`/api/admin/events/${selectedExamId}/access-codes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: newCode,
        maxUses: Number(maxUses) > 0 ? Number(maxUses) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Tạo mã thất bại", data.error);
      return;
    }
    toast.success(`Đã tạo mã dự thi: ${data.rawCode}`);
    setNewCode("");
    loadMonitor(selectedExamId);
  };

  const toggleAccessCode = async (codeId: string, current: boolean) => {
    if (!selectedExamId) return;
    await fetch(`/api/admin/events/${selectedExamId}/access-codes`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codeId, isActive: !current }),
    });
    loadMonitor(selectedExamId);
  };

  const addEnrollment = async () => {
    if (!selectedExamId || (!enrollClass.trim() && !enrollStudentId)) return;
    const res = await fetch(`/api/admin/events/${selectedExamId}/enrollments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: enrollStudentId || null,
        className: enrollClass.trim() || null,
      }),
    });
    if (res.ok) {
      toast.success("Đã cấp quyền tham gia kỳ thi");
      setEnrollClass("");
      setEnrollStudentId("");
      loadMonitor(selectedExamId);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#303247]">Quản lý Kỳ thi & Giám sát Phòng thi</h1>
        <p className="mt-1 text-sm text-[#55576A]">
          Điều khiển trạng thái mở/đóng, gia hạn, cấp mã dự thi, gán lớp/học sinh và theo dõi phòng thi trực tiếp.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECE8F2] bg-[#F7F7FC] text-xs font-bold text-[#55576A] uppercase">
                <tr>
                  <th className="px-4 py-3.5">Kỳ thi</th>
                  <th className="px-4 py-3.5">Truy cập</th>
                  <th className="px-4 py-3.5">Mở / Đóng</th>
                  <th className="px-4 py-3.5 text-right">Đang thi / Đã nộp</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Điều khiển</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8F2]">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#F7F7FC] transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#303247]">{ev.title}</p>
                      <p className="text-xs text-[#6E7085]">{ev.subject_name} • {ev.duration_minutes} phút</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <Badge tone="neutral">{ev.access_mode}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#55576A]">
                      <p>Mở: {formatDateTimeVi(ev.exam_start_at)}</p>
                      <p>Đóng: {formatDateTimeVi(ev.exam_end_at)}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-xs">
                      <span className="font-bold text-[#1F6E4C]">{ev.in_progress_count}</span> đang thi /{" "}
                      <span className="font-bold text-[#303247]">{ev.submitted_count}</span> đã nộp
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={ev.status === "OPEN" ? "mint" : ev.status === "CLOSED" ? "pink" : "neutral"}>
                        {EXAM_STATUS_LABELS[ev.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedExamId(ev.id)}
                        >
                          <Activity className="h-3.5 w-3.5" /> Giám sát & Mã
                        </Button>
                        {ev.status !== "OPEN" ? (
                          <Button size="sm" onClick={() => changeStatus(ev.id, "OPEN")}>
                            <Play className="h-3.5 w-3.5" /> Mở
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => changeStatus(ev.id, "CLOSED")}>
                            <Lock className="h-3.5 w-3.5" /> Đóng
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setExtendExam(ev);
                            setExtendEndAt("");
                          }}
                        >
                          Gia hạn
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

      {/* Live Monitor & Access Management Drawer/Panel */}
      {selectedExamId && monitor ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Theo dõi phòng thi trực tiếp: {monitor.exam.title}
                </h2>
                <p className="text-xs text-slate-500">Tự động cập nhật mỗi 8 giây dựa trên nhịp tim kết nối.</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => loadMonitor(selectedExamId)}>
                <RefreshCw className="h-3.5 w-3.5" /> Làm mới
              </Button>
            </div>

            {monitor.sessions.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Chưa có thí sinh vào phòng thi.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2">Thí sinh</th>
                      <th className="py-2">Trạng thái</th>
                      <th className="py-2 text-right">Đã trả lời</th>
                      <th className="py-2">Bắt đầu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monitor.sessions.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2">
                          <p className="font-semibold text-slate-900">{s.student_name}</p>
                          <p className="text-slate-500">{s.student_code} • {s.class_name}</p>
                        </td>
                        <td className="py-2">
                          <Badge
                            tone={
                              s.liveState === "ACTIVE"
                                ? "success"
                                : s.liveState === "DISCONNECTED"
                                  ? "warning"
                                  : s.liveState === "EXPIRED"
                                    ? "danger"
                                    : "neutral"
                            }
                          >
                            {s.liveState}
                          </Badge>
                        </td>
                        <td className="py-2 text-right tabular-nums font-medium">{s.answered_count} câu</td>
                        <td className="py-2 text-slate-500">{formatDateTimeVi(s.started_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Nhật ký sự kiện phòng thi (chỉ dùng tham khảo, không kết luận gian lận tự động)
              </p>
              <div className="max-h-40 overflow-y-auto space-y-1 text-xs">
                {monitor.events.slice(0, 15).map((ev) => (
                  <div key={ev.id} className="flex justify-between text-slate-600">
                    <span>
                      <strong>{ev.student_name}</strong> — {ev.event_type}
                    </span>
                    <span className="text-slate-400">{formatDateTimeVi(ev.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <div className="lg:col-span-5 space-y-6">
            <Card className="p-5 space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <KeyRound className="h-4 w-4 text-[var(--brand-primary)]" /> Mã tham gia kỳ thi
              </h3>
              <div className="flex gap-2">
                <Input
                  placeholder="Mã dự thi (VD: TOAN2026)"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                />
                <Input
                  placeholder="Lượt tối đa"
                  type="number"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  className="w-28"
                />
                <Button size="sm" onClick={createAccessCode}>
                  Cấp mã
                </Button>
              </div>
              <div className="space-y-1.5 text-xs">
                {monitor.accessCodes.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2">
                    <div>
                      <span className="font-mono-code font-semibold text-slate-900">{c.code_hint}</span>
                      <span className="ml-2 text-slate-500">
                        Đã dùng {c.current_uses}/{c.max_uses ?? "∞"}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleAccessCode(c.id, c.is_active)}
                    >
                      {c.is_active ? "Vô hiệu hóa" : "Kích hoạt"}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Shield className="h-4 w-4 text-[var(--brand-primary)]" /> Phân quyền kỳ thi riêng (Assigned)
              </h3>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Gán cả lớp (VD: 12A1)"
                    value={enrollClass}
                    onChange={(e) => setEnrollClass(e.target.value)}
                  />
                  <Button size="sm" onClick={addEnrollment}>
                    <Users className="h-3.5 w-3.5" /> Thêm
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Select value={enrollStudentId} onChange={(e) => setEnrollStudentId(e.target.value)}>
                    <option value="">-- Hoặc chọn từng học sinh --</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName} ({st.studentCode})
                      </option>
                    ))}
                  </Select>
                  <Button variant="outline" size="sm" onClick={addEnrollment}>
                    Gán
                  </Button>
                </div>
              </div>
              <div className="space-y-1 text-xs">
                {monitor.enrollments.map((en) => (
                  <div key={en.id} className="rounded bg-slate-50 px-2.5 py-1.5 text-slate-700">
                    {en.class_name ? `Lớp ${en.class_name}` : `${en.student_name} (${en.student_email})`}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      <Modal
        open={Boolean(extendExam)}
        onClose={() => setExtendExam(null)}
        title="Gia hạn thời gian đóng kỳ thi"
        footer={
          <>
            <Button variant="outline" onClick={() => setExtendExam(null)}>
              Hủy
            </Button>
            <Button onClick={handleExtend}>Xác nhận gia hạn</Button>
          </>
        }
      >
        <Input
          label="Thời điểm đóng đề mới"
          type="datetime-local"
          value={extendEndAt}
          onChange={(e) => setExtendEndAt(e.target.value)}
        />
      </Modal>
    </div>
  );
}

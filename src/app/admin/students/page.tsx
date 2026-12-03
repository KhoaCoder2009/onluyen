"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Download,
  History,
  KeyRound,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
  Upload,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { formatDateTimeVi } from "@/lib/utils";

interface StudentRow {
  id: string;
  studentCode: string | null;
  fullName: string;
  email: string;
  className: string | null;
  grade: string | null;
  status: "ACTIVE" | "LOCKED" | "DISABLED";
  createdAt: string;
  attemptCount: number;
}

export default function AdminStudentsPage() {
  const toast = useToast();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [className, setClassName] = useState("");
  const [grade, setGrade] = useState("12");
  const [password, setPassword] = useState("Student@123456");
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState<StudentRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StudentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [historyTarget, setHistoryTarget] = useState<{
    student: StudentRow;
    history: {
      session_id: string;
      exam_title: string;
      subject_name: string;
      started_at: string;
      total_score: number | null;
      max_score: number | null;
      status: string;
    }[];
  } | null>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("q", search.trim());
      if (statusFilter) qs.set("status", statusFilter);
      const res = await fetch(`/api/admin/students?${qs.toString()}`);
      const data = await res.json();
      setStudents(data.students || []);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const openCreate = () => {
    setEditing(null);
    setFullName("");
    setEmail("");
    setStudentCode("");
    setClassName("12A1");
    setGrade("12");
    setPassword("Student@123456");
    setCreateOpen(true);
  };

  const openEdit = (s: StudentRow) => {
    setEditing(s);
    setFullName(s.fullName);
    setEmail(s.email);
    setStudentCode(s.studentCode || "");
    setClassName(s.className || "");
    setGrade(s.grade || "12");
    setCreateOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/admin/students/${editing.id}` : "/api/admin/students";
      const method = editing ? "PATCH" : "POST";
      const payload = editing
        ? { fullName, studentCode, className, grade }
        : { fullName, email, studentCode, className, grade, password };
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Lưu học sinh thất bại", data.error);
        return;
      }
      toast.success(editing ? "Đã cập nhật học sinh" : "Đã tạo tài khoản học sinh mới");
      setCreateOpen(false);
      loadStudents();
    } finally {
      setSaving(false);
    }
  };

  const toggleLock = async (s: StudentRow) => {
    const next = s.status === "ACTIVE" ? "LOCKED" : "ACTIVE";
    const res = await fetch(`/api/admin/students/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      toast.success(next === "LOCKED" ? "Đã khóa tài khoản học sinh" : "Đã mở khóa tài khoản");
      loadStudents();
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget || !newPassword) return;
    const res = await fetch(`/api/admin/students/${resetTarget.id}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Đặt lại mật khẩu thất bại", data.error);
      return;
    }
    toast.success("Đã đặt lại mật khẩu an toàn");
    setResetTarget(null);
    setNewPassword("");
  };

  const viewHistory = async (s: StudentRow) => {
    const res = await fetch(`/api/admin/students/${s.id}`);
    const data = await res.json();
    if (res.ok) {
      setHistoryTarget({ student: s, history: data.history || [] });
    }
  };

  const handleImportExcel = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/students/import", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Nhập Excel thất bại", data.error);
      return;
    }
    toast.success(data.message);
    loadStudents();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#303247]">Quản lý Học sinh</h1>
          <p className="mt-1 text-sm text-[#55576A]">
            Quản lý tài khoản học sinh, khóa/mở khóa, đặt lại mật khẩu và theo dõi lịch sử thi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/admin/reports/export?type=students&format=xlsx">
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" /> Xuất Excel
            </Button>
          </a>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#ECE8F2] bg-white px-3 py-1.5 text-xs font-semibold text-[#303247] shadow-[var(--shadow-soft-xs)] hover:bg-[#F7F7FC]">
            <Upload className="h-3.5 w-3.5" /> Nhập Excel
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportExcel(f);
              }}
            />
          </label>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Thêm học sinh
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm theo tên, email hoặc mã học sinh..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="LOCKED">Đang bị khóa</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : students.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title="Không có học sinh nào phù hợp" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECE8F2] bg-[#F7F7FC] text-xs font-bold text-[#55576A] uppercase">
                <tr>
                  <th className="px-4 py-3.5">Mã HS</th>
                  <th className="px-4 py-3.5">Họ tên & Tài khoản</th>
                  <th className="px-4 py-3.5">Lớp / Khối</th>
                  <th className="px-4 py-3.5 text-right">Lượt thi</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8F2]">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F7FC] transition-colors">
                    <td className="px-4 py-3.5 font-mono-code text-xs font-semibold text-[#5346A8]">
                      {s.studentCode || "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#303247]">{s.fullName}</p>
                      <p className="text-xs text-[#6E7085]">{s.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#55576A]">
                      {s.className || "—"} • Khối {s.grade || "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-[#303247]">{s.attemptCount}</td>
                    <td className="px-4 py-3.5">
                      <Badge tone={s.status === "ACTIVE" ? "mint" : "pink"}>
                        {s.status === "ACTIVE" ? "Hoạt động" : "Đã khóa"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => viewHistory(s)} title="Lịch sử thi">
                          <History className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                          Sửa
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleLock(s)}
                          title={s.status === "ACTIVE" ? "Khóa tài khoản" : "Mở khóa"}
                        >
                          {s.status === "ACTIVE" ? (
                            <Lock className="h-4 w-4 text-amber-600" />
                          ) : (
                            <Unlock className="h-4 w-4 text-emerald-600" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setResetTarget(s)}
                          title="Đặt lại mật khẩu"
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(s)}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          title="Xóa tài khoản học sinh"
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

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editing ? "Chỉnh sửa thông tin học sinh" : "Thêm tài khoản học sinh"}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Lưu học sinh
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-3">
          <Input label="Họ và tên" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          {!editing ? (
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          ) : null}
          <div className="grid grid-cols-3 gap-2">
            <Input label="Mã HS" value={studentCode} onChange={(e) => setStudentCode(e.target.value)} />
            <Input label="Lớp" value={className} onChange={(e) => setClassName(e.target.value)} />
            <Select label="Khối" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="10">10</option>
              <option value="11">11</option>
              <option value="12">12</option>
            </Select>
          </div>
          {!editing ? (
            <Input
              label="Mật khẩu khởi tạo"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          ) : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Đặt lại mật khẩu: ${resetTarget?.fullName}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Hủy
            </Button>
            <Button onClick={handleResetPassword}>Cập nhật mật khẩu</Button>
          </>
        }
      >
        <Input
          label="Mật khẩu mới (tối thiểu 6 ký tự)"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </Modal>

      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Lịch sử thi — ${historyTarget?.student.fullName}`}
        maxWidth="max-w-2xl"
      >
        {historyTarget?.history.length === 0 ? (
          <p className="text-sm text-slate-500">Học sinh này chưa tham gia kỳ thi nào.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-sm">
            {historyTarget?.history.map((h) => (
              <div key={h.session_id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold text-slate-900">{h.exam_title}</p>
                  <p className="text-xs text-slate-500">
                    {h.subject_name} • {formatDateTimeVi(h.started_at)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-900 tabular-nums">
                    {h.total_score !== null ? `${Number(h.total_score).toFixed(2)}/${h.max_score}` : "—"}
                  </p>
                  <p className="text-xs text-slate-500">{h.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            const res = await fetch(`/api/admin/students/${deleteTarget.id}`, {
              method: "DELETE",
            });
            const data = await res.json();
            if (!res.ok) {
              toast.error("Xóa tài khoản thất bại", data.error);
              return;
            }
            toast.success(`Đã xóa tài khoản ${deleteTarget.fullName}`);
            setDeleteTarget(null);
            loadStudents();
          } finally {
            setDeleting(false);
          }
        }}
        title="Xác nhận xóa tài khoản học sinh"
        description={`Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản "${deleteTarget?.fullName}" (${deleteTarget?.email}) cùng toàn bộ lịch sử bài thi của tài khoản này?`}
        confirmLabel="Xóa tài khoản"
        loading={deleting}
      />
    </div>
  );
}

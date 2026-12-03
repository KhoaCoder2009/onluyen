"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Edit3, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";

interface SubjectItem {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  questionCount: number;
  examCount: number;
}

const ICONS = [
  { value: "calculator", label: "Toán học (calculator)" },
  { value: "atom", label: "Vật lí (atom)" },
  { value: "flask", label: "Hóa học (flask)" },
  { value: "landmark", label: "Lịch sử (landmark)" },
  { value: "dna", label: "Sinh học (dna)" },
  { value: "terminal", label: "Tin học (terminal)" },
  { value: "languages", label: "Tiếng Anh (languages)" },
  { value: "book", label: "Môn khác (book)" },
];

export default function AdminSubjectsPage() {
  const toast = useToast();
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectItem | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("book");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState(1);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SubjectItem | null>(null);

  const fetchSubjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/subjects");
      const data = await res.json();
      setSubjects(data.subjects || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setIcon("book");
    setDescription("");
    setSortOrder(subjects.length + 1);
    setModalOpen(true);
  };

  const openEdit = (s: SubjectItem) => {
    setEditing(s);
    setName(s.name);
    setIcon(s.icon);
    setDescription(s.description);
    setSortOrder(s.sortOrder);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/admin/subjects/${editing.id}` : "/api/admin/subjects";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, icon, description, sortOrder: Number(sortOrder) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Lỗi lưu môn thi", data.error);
        return;
      }
      toast.success(editing ? "Đã cập nhật môn thi" : "Đã tạo môn thi mới");
      setModalOpen(false);
      fetchSubjects();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (s: SubjectItem) => {
    const res = await fetch(`/api/admin/subjects/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !s.isActive }),
    });
    if (res.ok) {
      toast.success(s.isActive ? "Đã tạm ẩn môn học" : "Đã kích hoạt môn học");
      fetchSubjects();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/admin/subjects/${deleteTarget.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Không thể xóa môn học", data.error);
    } else {
      toast.success("Đã xóa môn học");
      fetchSubjects();
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#303247]">Quản lý Môn thi</h1>
          <p className="mt-1 text-sm text-[#55576A]">
            Cấu hình danh sách môn học, thứ tự hiển thị và trạng thái hoạt động.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Thêm môn thi
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="Chưa có môn thi nào"
          description="Hãy thêm môn học đầu tiên để bắt đầu xây dựng ngân hàng câu hỏi."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECE8F2] bg-[#F7F7FC] text-xs font-bold text-[#55576A] uppercase">
                <tr>
                  <th className="px-4 py-3.5">Thứ tự</th>
                  <th className="px-4 py-3.5">Tên môn</th>
                  <th className="px-4 py-3.5">Mô tả</th>
                  <th className="px-4 py-3.5 text-right">Câu hỏi</th>
                  <th className="px-4 py-3.5 text-right">Đề thi</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8F2]">
                {subjects.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F7FC] transition-colors">
                    <td className="px-4 py-3.5 font-semibold text-[#6E7085] tabular-nums">{s.sortOrder}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#303247]">{s.name}</p>
                      <p className="text-xs text-[#6E7085]">/{s.slug}</p>
                    </td>
                    <td className="px-4 py-3.5 max-w-md text-[#55576A] truncate">{s.description}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-[#303247]">{s.questionCount}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-[#303247]">{s.examCount}</td>
                    <td className="px-4 py-3.5">
                      <Badge tone={s.isActive ? "mint" : "neutral"}>
                        {s.isActive ? "Đang bật" : "Đã ẩn"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(s)} title="Chỉnh sửa">
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleActive(s)}
                          title={s.isActive ? "Tạm ẩn môn" : "Bật môn"}
                        >
                          {s.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(s)}
                          className="text-[#9E2F5A] hover:bg-[#FFE1EC] hover:text-[#7D2245]"
                          title="Xóa môn (nếu chưa có dữ liệu)"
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
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Chỉnh sửa môn thi" : "Thêm môn thi mới"}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Lưu thông tin
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="Tên môn học" value={name} onChange={(e) => setName(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Biểu tượng" value={icon} onChange={(e) => setIcon(e.target.value)}>
              {ICONS.map((ic) => (
                <option key={ic.value} value={ic.value}>
                  {ic.label}
                </option>
              ))}
            </Select>
            <Input
              label="Thứ tự hiển thị"
              type="number"
              min={1}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
            />
          </div>
          <Textarea
            label="Mô tả ngắn"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Xác nhận xóa môn học"
        description={`Bạn có chắc muốn xóa môn "${deleteTarget?.name}"? Hệ thống chỉ cho phép xóa nếu môn này chưa gắn với đề thi hoặc câu hỏi nào.`}
        confirmLabel="Xóa môn"
      />
    </div>
  );
}

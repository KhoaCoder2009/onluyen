"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import { RichContent } from "@/components/shared/RichContent";
import { useToast } from "@/components/ui/Toast";
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type QuestionRecord,
} from "@/lib/types";

export default function AdminQuestionsPage() {
  const toast = useToast();
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [subjectId, setSubjectId] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [questionType, setQuestionType] = useState("");
  const [grade, setGrade] = useState("");
  const [search, setSearch] = useState("");

  const [previewQ, setPreviewQ] = useState<QuestionRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuestionRecord | null>(null);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (subjectId) qs.set("subjectId", subjectId);
      if (difficulty) qs.set("difficulty", difficulty);
      if (questionType) qs.set("questionType", questionType);
      if (grade) qs.set("grade", grade);
      if (search.trim()) qs.set("q", search.trim());
      const res = await fetch(`/api/admin/questions?${qs.toString()}`);
      const data = await res.json();
      setQuestions(data.questions || []);
    } finally {
      setLoading(false);
    }
  }, [subjectId, difficulty, questionType, grade, search]);

  useEffect(() => {
    fetch("/api/admin/subjects")
      .then((r) => r.json())
      .then((d) => setSubjects(d.subjects || []));
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/admin/questions/${id}/duplicate`, { method: "POST" });
    if (res.ok) {
      toast.success("Đã nhân bản câu hỏi");
      loadQuestions();
    } else {
      toast.error("Không thể nhân bản câu hỏi");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/admin/questions/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Đã xóa / lưu trữ câu hỏi");
      loadQuestions();
    } else {
      toast.error("Xóa câu hỏi thất bại");
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#303247]">Ngân hàng Câu hỏi</h1>
          <p className="mt-1 text-sm text-[#55576A]">
            Quản lý câu hỏi theo môn, khối lớp, chương, mức độ và 7 định dạng chuẩn hóa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={`/api/admin/questions/export?format=xlsx${subjectId ? `&subjectId=${subjectId}` : ""}`}>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" /> Xuất Excel
            </Button>
          </a>
          <Link href="/admin/questions/import">
            <Button variant="outline" size="sm">
              <FileSpreadsheet className="h-4 w-4" /> Nhập tệp
            </Button>
          </Link>
          <Link href="/admin/questions/create">
            <Button size="sm">
              <Plus className="h-4 w-4" /> Tạo câu hỏi
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm nội dung, chương..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">Tất cả môn học</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Select value={questionType} onChange={(e) => setQuestionType(e.target.value)}>
            <option value="">Tất cả dạng câu</option>
            {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </Select>
          <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="">Tất cả mức độ</option>
            {Object.entries(DIFFICULTY_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </Select>
          <Select value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="">Tất cả khối lớp</option>
            <option value="10">Khối 10</option>
            <option value="11">Khối 11</option>
            <option value="12">Khối 12</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : questions.length === 0 ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Không tìm thấy câu hỏi phù hợp"
          description="Thử thay đổi bộ lọc tìm kiếm hoặc tạo câu hỏi mới."
          action={
            <Link href="/admin/questions/create">
              <Button size="sm">Tạo câu hỏi đầu tiên</Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECE8F2] bg-[#F7F7FC] text-xs font-bold text-[#55576A] uppercase">
                <tr>
                  <th className="px-4 py-3.5">Môn / Chương</th>
                  <th className="px-4 py-3.5">Nội dung</th>
                  <th className="px-4 py-3.5">Dạng & Mức độ</th>
                  <th className="px-4 py-3.5 text-right">Điểm</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8F2]">
                {questions.map((q) => (
                  <tr key={q.id} className="hover:bg-[#F7F7FC] transition-colors">
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <p className="font-bold text-[#303247]">{q.subjectName}</p>
                      <p className="text-xs text-[#6E7085]">
                        Khối {q.grade} {q.chapter ? `• ${q.chapter}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-md">
                      <div className="line-clamp-2 text-[#303247]">
                        <RichContent content={q.content} />
                      </div>
                      {q.topic ? (
                        <p className="mt-1 text-xs text-[#6E7085]">Chủ đề: {q.topic}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <Badge tone="neutral">{QUESTION_TYPE_LABELS[q.questionType]}</Badge>
                        <Badge tone="lavender">{DIFFICULTY_LABELS[q.difficulty]}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right font-medium tabular-nums">
                      {q.defaultPoints}
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setPreviewQ(q)} title="Xem trước">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Link href={`/admin/questions/${q.id}/edit`}>
                          <Button variant="ghost" size="sm" title="Chỉnh sửa">
                            <Edit3 className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDuplicate(q.id)}
                          title="Nhân bản"
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(q)}
                          className="text-red-600 hover:bg-red-50"
                          title="Xóa"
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
        open={Boolean(previewQ)}
        onClose={() => setPreviewQ(null)}
        title="Xem trước câu hỏi"
        maxWidth="max-w-2xl"
      >
        {previewQ ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="neutral">{previewQ.subjectName}</Badge>
              <Badge tone="brand">{QUESTION_TYPE_LABELS[previewQ.questionType]}</Badge>
              <Badge tone="info">{DIFFICULTY_LABELS[previewQ.difficulty]}</Badge>
            </div>
            <RichContent
              content={previewQ.content}
              media={previewQ.media}
              codeSnippet={previewQ.codeSnippet}
            />
            {previewQ.explanation ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm">
                <p className="font-semibold text-emerald-900">Lời giải chi tiết:</p>
                <RichContent content={previewQ.explanation} className="mt-1" />
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Xóa câu hỏi"
        description="Nếu câu hỏi đã được gắn vào đề thi trước đây, hệ thống sẽ chuyển sang trạng thái lưu trữ để không làm hỏng dữ liệu đề thi cũ."
        confirmLabel="Xác nhận xóa"
      />
    </div>
  );
}

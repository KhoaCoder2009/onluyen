"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckSquare, Save } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormFields";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import { RichContent } from "@/components/shared/RichContent";
import { useToast } from "@/components/ui/Toast";
import { formatDateTimeVi } from "@/lib/utils";

interface QueueItem {
  session_id: string;
  student_name: string;
  student_code: string | null;
  class_name: string | null;
  exam_title: string;
  subject_name: string;
  automatic_score: number;
  manual_score: number;
  total_score: number;
  max_score: number;
  grading_status: string;
  submitted_at: string | null;
}

interface EssayPrompt {
  questionId: string;
  orderIndex: number;
  content: string;
  rubric: string | null;
  maxScore: number;
  studentText: string;
  currentScore: number | null;
  currentFeedback: string;
}

export default function AdminGradingPage() {
  const toast = useToast();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [essayQuestions, setEssayQuestions] = useState<EssayPrompt[]>([]);
  const [sessionMeta, setSessionMeta] = useState<{
    studentName: string;
    examTitle: string;
    subjectName: string;
  } | null>(null);
  const [history, setHistory] = useState<
    {
      id: string;
      grader_name: string | null;
      previous_score: number | null;
      new_score: number;
      reason: string | null;
      created_at: string;
    }[]
  >([]);
  const [inputs, setInputs] = useState<Record<string, { score: string; feedback: string }>>({});
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/grading");
      const data = await res.json();
      setQueue(data.queue || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const openSession = async (sessionId: string) => {
    setSelectedSessionId(sessionId);
    const res = await fetch(`/api/admin/grading/${sessionId}`);
    if (!res.ok) return;
    const data = await res.json();
    setSessionMeta(data.session);
    const prompts: EssayPrompt[] = data.essayQuestions || [];
    setEssayQuestions(prompts);
    setHistory(data.history || []);

    const nextInputs: Record<string, { score: string; feedback: string }> = {};
    for (const p of prompts) {
      nextInputs[p.questionId] = {
        score: p.currentScore !== null ? String(p.currentScore) : "0",
        feedback: p.currentFeedback || "",
      };
    }
    setInputs(nextInputs);
  };

  const handleSaveGrades = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionId) return;
    setSaving(true);
    try {
      const grades = essayQuestions.map((q) => ({
        questionId: q.questionId,
        score: Number(inputs[q.questionId]?.score || 0),
        feedback: inputs[q.questionId]?.feedback || "",
      }));

      const res = await fetch(`/api/admin/grading/${selectedSessionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grades, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Lưu điểm thất bại", data.error);
        return;
      }
      toast.success("Đã lưu điểm chấm tự luận", `Tổng điểm mới: ${data.totalScore}`);
      setReason("");
      await loadQueue();
      await openSession(selectedSessionId);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#303247]">Chấm bài Tự luận</h1>
        <p className="mt-1 text-sm text-[#55576A]">
          Chấm điểm câu tự luận, ghi nhận xét, tự động cập nhật tổng điểm và lưu vết lịch sử thay đổi điểm.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : queue.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title="Không có bài thi nào có câu tự luận"
          description="Khi học sinh nộp đề thi chứa câu hỏi tự luận, bài làm sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-3">
            {queue.map((item) => (
              <button
                key={item.session_id}
                type="button"
                onClick={() => openSession(item.session_id)}
                className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                  selectedSessionId === item.session_id
                    ? "border-[#DDD4FB] bg-[#E9E2FF]/65 shadow-[var(--shadow-soft-xs)]"
                    : "border-[#ECE8F2] bg-white hover:bg-[#F7F7FC]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#303247]">{item.student_name}</p>
                    <p className="text-xs text-[#6E7085]">
                      {item.student_code} • {item.exam_title}
                    </p>
                  </div>
                  <Badge tone={item.grading_status === "PENDING_MANUAL" ? "butter" : "mint"}>
                    {item.grading_status === "PENDING_MANUAL" ? "Chờ chấm" : "Đã chấm"}
                  </Badge>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-[#55576A]">
                  <span>{item.subject_name}</span>
                  <span className="font-bold text-[#303247] tabular-nums">
                    Điểm hiện tại: {Number(item.total_score).toFixed(2)}/{item.max_score}
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            {!selectedSessionId || !sessionMeta ? (
              <Card className="p-8 text-center text-sm text-slate-500">
                Chọn một bài làm ở danh sách bên trái để chấm điểm tự luận.
              </Card>
            ) : (
              <form onSubmit={handleSaveGrades} className="space-y-4">
                <Card className="p-5 space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-base font-semibold text-slate-900">
                      Bài làm của {sessionMeta.studentName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {sessionMeta.subjectName} • {sessionMeta.examTitle}
                    </p>
                  </div>

                  {essayQuestions.map((q) => (
                    <div key={q.questionId} className="space-y-3 rounded-xl border border-slate-200 p-4">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Câu {q.orderIndex} (Tối đa {q.maxScore} điểm)</span>
                      </div>
                      <RichContent content={q.content} />
                      {q.rubric ? (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-900 space-y-1">
                          <p className="font-semibold">Hướng dẫn chấm:</p>
                          <RichContent content={q.rubric} />
                        </div>
                      ) : null}

                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                        <p className="text-xs font-semibold text-slate-500 mb-1">Bài viết của học sinh:</p>
                        <p className="whitespace-pre-wrap text-sm text-slate-900">
                          {q.studentText || "(Thí sinh bỏ trống câu này)"}
                        </p>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <Input
                          label={`Điểm (0 - ${q.maxScore})`}
                          type="number"
                          step="0.25"
                          min={0}
                          max={q.maxScore}
                          value={inputs[q.questionId]?.score ?? "0"}
                          onChange={(e) =>
                            setInputs((prev) => ({
                              ...prev,
                              [q.questionId]: {
                                ...prev[q.questionId],
                                score: e.target.value,
                              },
                            }))
                          }
                          required
                        />
                        <div className="sm:col-span-2">
                          <Input
                            label="Nhận xét của giám khảo"
                            value={inputs[q.questionId]?.feedback ?? ""}
                            onChange={(e) =>
                              setInputs((prev) => ({
                                ...prev,
                                [q.questionId]: {
                                  ...prev[q.questionId],
                                  feedback: e.target.value,
                                },
                              }))
                            }
                            placeholder="Nhập nhận xét chi tiết cho học sinh..."
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <Textarea
                    label="Ghi chú / Lý do chấm hoặc chỉnh sửa điểm"
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="VD: Chấm lần đầu / Cập nhật điểm phúc khảo..."
                  />

                  <Button type="submit" loading={saving}>
                    <Save className="h-4 w-4" /> Lưu điểm & Cập nhật tổng điểm
                  </Button>
                </Card>

                {history.length > 0 ? (
                  <Card className="p-4">
                    <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                      Lịch sử thay đổi điểm
                    </h3>
                    <div className="space-y-1.5 text-xs text-slate-600">
                      {history.map((h) => (
                        <div key={h.id} className="flex justify-between">
                          <span>
                            <strong>{h.grader_name || "Admin"}</strong>: {h.previous_score ?? "Chưa có"} →{" "}
                            <strong className="text-slate-900">{h.new_score}</strong> ({h.reason})
                          </span>
                          <span className="text-slate-400">{formatDateTimeVi(h.created_at)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                ) : null}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

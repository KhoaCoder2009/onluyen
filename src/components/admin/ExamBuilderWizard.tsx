"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Plus,
  Rocket,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { Badge, Card } from "@/components/ui/Surface";
import { RichContent } from "@/components/shared/RichContent";
import { useToast } from "@/components/ui/Toast";
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type QuestionRecord,
  type SnapshotQuestion,
} from "@/lib/types";

interface SelectedExamQuestion {
  questionId: string;
  points: number;
  snapshot: SnapshotQuestion;
}

interface AvailabilityResponse {
  canGenerate: boolean;
  totalRequired: number;
  totalAvailable: number;
  message: string;
  breakdown: {
    difficulty: string;
    label: string;
    required: number;
    available: number;
    deficit: number;
  }[];
}

const STEPS = [
  "1. Thông tin",
  "2. Cấu trúc",
  "3. Nguồn câu hỏi",
  "4. Cấu hình",
  "5. Xem trước",
  "6. Xuất bản",
];

function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ExamBuilderWizard({ examId }: { examId?: string }) {
  const router = useRouter();
  const toast = useToast();

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(Boolean(examId));
  const [saving, setSaving] = useState(false);

  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [bankQuestions, setBankQuestions] = useState<QuestionRecord[]>([]);

  // Step 1: Info
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [grade, setGrade] = useState("12");
  const [examType, setExamType] = useState("Kiểm tra định kỳ");
  const [description, setDescription] = useState("");
  const [rules, setRules] = useState(
    "Thí sinh làm bài độc lập trong thời gian quy định. Hệ thống tự động lưu đáp án theo thời gian thực."
  );

  // Step 2: Structure
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [totalPoints, setTotalPoints] = useState(10);
  const [roundingPrecision, setRoundingPrecision] = useState(2);
  const [attemptLimit, setAttemptLimit] = useState(1);

  // Step 3: Source (Manual vs Auto)
  const [generationMode, setGenerationMode] = useState<"MANUAL" | "AUTO">("MANUAL");
  const [selectedQuestions, setSelectedQuestions] = useState<SelectedExamQuestion[]>([]);
  const [manualSearch, setManualSearch] = useState("");

  // Auto generator criteria
  const [autoTotalQuestions, setAutoTotalQuestions] = useState(10);
  const [autoChapters, setAutoChapters] = useState("");
  const [autoIsPercentage, setAutoIsPercentage] = useState(true);
  const [pctRec, setPctRec] = useState(20);
  const [pctComp, setPctComp] = useState(30);
  const [pctApp, setPctApp] = useState(30);
  const [pctHigh, setPctHigh] = useState(20);
  const [autoCheck, setAutoCheck] = useState<AvailabilityResponse | null>(null);
  const [checkingAuto, setCheckingAuto] = useState(false);

  // Step 4: Policies & Schedule
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [showQuestionPoints, setShowQuestionPoints] = useState(true);
  const [resultPolicy, setResultPolicy] = useState("IMMEDIATE");
  const [answerReviewPolicy, setAnswerReviewPolicy] = useState("WITH_EXPLANATION");
  const [lateJoinPolicy, setLateJoinPolicy] = useState("CLAMP_TO_END");
  const [accessMode, setAccessMode] = useState("PUBLIC");
  const [examStartAt, setExamStartAt] = useState("");
  const [examEndAt, setExamEndAt] = useState("");

  useEffect(() => {
    fetch("/api/admin/subjects")
      .then((r) => r.json())
      .then((d) => {
        const list = d.subjects || [];
        setSubjects(list);
        if (!examId && list.length > 0) setSubjectId(list[0].id);
      });
  }, [examId]);

  useEffect(() => {
    if (!subjectId) return;
    fetch(`/api/admin/questions?subjectId=${subjectId}`)
      .then((r) => r.json())
      .then((d) => setBankQuestions(d.questions || []));
  }, [subjectId]);

  useEffect(() => {
    if (!examId) return;
    fetch(`/api/admin/exams/${examId}`)
      .then((r) => r.json())
      .then((d) => {
        const ex = d.exam;
        if (!ex) return;
        setTitle(ex.title);
        setSubjectId(ex.subjectId);
        setGrade(ex.grade);
        setExamType(ex.examType);
        setDescription(ex.description || "");
        setRules(ex.rules || "");
        setDurationMinutes(ex.durationMinutes);
        setTotalPoints(ex.totalPoints);
        setRoundingPrecision(ex.roundingPrecision);
        setAttemptLimit(ex.attemptLimit);
        setGenerationMode(ex.generationMode || "MANUAL");
        setShuffleQuestions(ex.shuffleQuestions);
        setShuffleOptions(ex.shuffleOptions);
        setShowQuestionPoints(ex.showQuestionPoints);
        setResultPolicy(ex.resultPolicy);
        setAnswerReviewPolicy(ex.answerReviewPolicy);
        setLateJoinPolicy(ex.lateJoinPolicy);
        setAccessMode(ex.accessMode);
        setExamStartAt(toDatetimeLocal(ex.examStartAt));
        setExamEndAt(toDatetimeLocal(ex.examEndAt));
        if (Array.isArray(d.questions)) {
          setSelectedQuestions(
            d.questions.map((q: { questionId: string; points: number; snapshot: SnapshotQuestion }) => ({
              questionId: q.questionId || q.snapshot.questionId,
              points: q.points,
              snapshot: q.snapshot,
            }))
          );
        }
      })
      .finally(() => setLoading(false));
  }, [examId]);

  const addQuestionFromBank = (q: QuestionRecord) => {
    if (selectedQuestions.some((x) => x.questionId === q.id)) {
      toast.info("Câu hỏi đã nằm trong đề thi");
      return;
    }
    const snap: SnapshotQuestion = {
      questionId: q.id,
      orderIndex: selectedQuestions.length + 1,
      points: q.defaultPoints,
      questionType: q.questionType,
      difficulty: q.difficulty,
      chapter: q.chapter,
      topic: q.topic,
      content: q.content,
      media: q.media,
      codeSnippet: q.codeSnippet,
      options: q.options,
      correctAnswer: q.correctAnswer,
      gradingConfig: q.gradingConfig,
      explanation: q.explanation,
      groupKey: q.groupKey,
    };
    setSelectedQuestions((prev) => [
      ...prev,
      { questionId: q.id, points: q.defaultPoints, snapshot: snap },
    ]);
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= selectedQuestions.length) return;
    setSelectedQuestions((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const buildAutoPayload = () => ({
    subjectId,
    grade: grade || "ALL",
    chapters: autoChapters
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    totalQuestions: Number(autoTotalQuestions),
    totalPoints: Number(totalPoints),
    distribution: {
      RECOGNITION: Number(pctRec),
      COMPREHENSION: Number(pctComp),
      APPLICATION: Number(pctApp),
      HIGH_APPLICATION: Number(pctHigh),
    },
    isPercentage: autoIsPercentage,
  });

  const handleCheckAuto = async () => {
    setCheckingAuto(true);
    try {
      const res = await fetch("/api/admin/exams/auto-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildAutoPayload()),
      });
      const data = await res.json();
      setAutoCheck(data);
    } finally {
      setCheckingAuto(false);
    }
  };

  const handleGenerateAuto = async () => {
    setCheckingAuto(true);
    try {
      const res = await fetch("/api/admin/exams/auto-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildAutoPayload()),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Không thể sinh đề tự động", data.error);
        await handleCheckAuto();
        return;
      }
      const list: SnapshotQuestion[] = data.questions || [];
      setSelectedQuestions(
        list.map((snap) => ({
          questionId: snap.questionId,
          points: snap.points,
          snapshot: snap,
        }))
      );
      setAutoCheck(data.check);
      toast.success(`Đã chọn tự động ${list.length} câu hỏi từ ngân hàng`);
    } finally {
      setCheckingAuto(false);
    }
  };

  const saveExam = async (publishAfter: boolean) => {
    if (!title.trim() || !subjectId) {
      toast.error("Thiếu thông tin", "Vui lòng nhập tên đề và chọn môn học.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title,
        subjectId,
        grade,
        examType,
        description,
        rules,
        durationMinutes: Number(durationMinutes),
        totalPoints: Number(totalPoints),
        roundingPrecision: Number(roundingPrecision),
        attemptLimit: Number(attemptLimit),
        shuffleQuestions,
        shuffleOptions,
        showQuestionPoints,
        resultPolicy,
        answerReviewPolicy,
        lateJoinPolicy,
        accessMode,
        examStartAt: examStartAt ? new Date(examStartAt).toISOString() : null,
        examEndAt: examEndAt ? new Date(examEndAt).toISOString() : null,
        generationMode,
        generationConfig: generationMode === "AUTO" ? buildAutoPayload() : null,
        questions: selectedQuestions.map((q) => ({
          questionId: q.questionId,
          points: Number(q.points),
          snapshot: q.snapshot,
        })),
      };

      const url = examId ? `/api/admin/exams/${examId}` : "/api/admin/exams";
      const method = examId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Lưu đề thi thất bại", data.error);
        return;
      }

      const savedId = examId || data.id;
      if (publishAfter) {
        const pubRes = await fetch(`/api/admin/exams/${savedId}/publish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        const pubData = await pubRes.json();
        if (!pubRes.ok) {
          toast.error(
            "Đã lưu nháp nhưng không thể xuất bản",
            Array.isArray(pubData.errors) ? pubData.errors.join(" ") : pubData.error
          );
          if (!examId) router.push(`/admin/exams/${savedId}/edit`);
          return;
        }
        toast.success("Đã xuất bản đề thi thành công");
      } else {
        toast.success("Đã lưu bản nháp đề thi");
      }

      router.push("/admin/exams");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const sumSelectedPoints = Number(
    selectedQuestions.reduce((s, q) => s + Number(q.points || 0), 0).toFixed(2)
  );
  const filteredBank = bankQuestions.filter(
    (q) =>
      !manualSearch.trim() ||
      q.content.toLowerCase().includes(manualSearch.toLowerCase()) ||
      q.chapter.toLowerCase().includes(manualSearch.toLowerCase())
  );

  if (loading) {
    return <Card className="p-8 text-sm text-slate-500">Đang tải thông tin đề thi...</Card>;
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <div className="flex flex-wrap gap-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              step === idx
                ? "border-[#DDD4FB] bg-[#E9E2FF] text-[#5346A8] shadow-[var(--shadow-soft-xs)]"
                : "border-[#ECE8F2] bg-white text-[#55576A] hover:bg-[#F7F7FC] hover:text-[#303247]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Step 1: Basic Info */}
      {step === 0 && (
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Bước 1: Thông tin đề thi</h2>
          <Input
            label="Tên đề thi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Đề kiểm tra giữa kỳ I môn Toán 12"
            required
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Môn thi" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select label="Khối lớp" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="10">Khối 10</option>
              <option value="11">Khối 11</option>
              <option value="12">Khối 12</option>
            </Select>
            <Input
              label="Loại kỳ thi"
              value={examType}
              onChange={(e) => setExamType(e.target.value)}
            />
          </div>
          <Textarea label="Mô tả đề thi" value={description} onChange={(e) => setDescription(e.target.value)} />
          <Textarea label="Quy định phòng thi" value={rules} onChange={(e) => setRules(e.target.value)} />
        </Card>
      )}

      {/* Step 2: Structure */}
      {step === 1 && (
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Bước 2: Cấu trúc & Điểm số</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <Input
              label="Thời gian làm bài (phút)"
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
            <Input
              label="Tổng điểm kỳ vọng"
              type="number"
              step="0.5"
              min={1}
              value={totalPoints}
              onChange={(e) => setTotalPoints(Number(e.target.value))}
            />
            <Select
              label="Làm tròn điểm"
              value={roundingPrecision}
              onChange={(e) => setRoundingPrecision(Number(e.target.value))}
            >
              <option value={0}>Làm tròn số nguyên</option>
              <option value={1}>1 chữ số thập phân</option>
              <option value={2}>2 chữ số thập phân</option>
            </Select>
            <Input
              label="Số lần được thi"
              type="number"
              min={1}
              value={attemptLimit}
              onChange={(e) => setAttemptLimit(Number(e.target.value))}
            />
          </div>
        </Card>
      )}

      {/* Step 3: Question Source */}
      {step === 2 && (
        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">
                Bước 3: Chọn nguồn câu hỏi ({selectedQuestions.length} câu • Tổng {sumSelectedPoints} điểm)
              </h2>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setGenerationMode("MANUAL")}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                    generationMode === "MANUAL"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600"
                  }`}
                >
                  A. Chọn thủ công
                </button>
                <button
                  type="button"
                  onClick={() => setGenerationMode("AUTO")}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                    generationMode === "AUTO"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600"
                  }`}
                >
                  B. Tự động sinh từ ngân hàng
                </button>
              </div>
            </div>

            {generationMode === "AUTO" ? (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="Tổng số câu hỏi"
                    type="number"
                    min={1}
                    value={autoTotalQuestions}
                    onChange={(e) => setAutoTotalQuestions(Number(e.target.value))}
                  />
                  <Input
                    label="Phạm vi chương (cách nhau dấu phẩy)"
                    value={autoChapters}
                    onChange={(e) => setAutoChapters(e.target.value)}
                    placeholder="VD: Chương 1, Chương 2, Chương 3"
                  />
                  <Select
                    label="Đơn vị phân bố"
                    value={autoIsPercentage ? "PCT" : "COUNT"}
                    onChange={(e) => setAutoIsPercentage(e.target.value === "PCT")}
                  >
                    <option value="PCT">Theo tỷ lệ phần trăm (%)</option>
                    <option value="COUNT">Theo số lượng câu trực tiếp</option>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Input
                    label={`Nhận biết ${autoIsPercentage ? "(%)" : "(câu)"}`}
                    type="number"
                    min={0}
                    value={pctRec}
                    onChange={(e) => setPctRec(Number(e.target.value))}
                  />
                  <Input
                    label={`Thông hiểu ${autoIsPercentage ? "(%)" : "(câu)"}`}
                    type="number"
                    min={0}
                    value={pctComp}
                    onChange={(e) => setPctComp(Number(e.target.value))}
                  />
                  <Input
                    label={`Vận dụng ${autoIsPercentage ? "(%)" : "(câu)"}`}
                    type="number"
                    min={0}
                    value={pctApp}
                    onChange={(e) => setPctApp(Number(e.target.value))}
                  />
                  <Input
                    label={`Vận dụng cao ${autoIsPercentage ? "(%)" : "(câu)"}`}
                    type="number"
                    min={0}
                    value={pctHigh}
                    onChange={(e) => setPctHigh(Number(e.target.value))}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={handleCheckAuto} loading={checkingAuto}>
                    Kiểm tra ngân hàng câu hỏi
                  </Button>
                  <Button type="button" onClick={handleGenerateAuto} loading={checkingAuto}>
                    <Sparkles className="h-4 w-4" />
                    Sinh danh sách câu hỏi tự động
                  </Button>
                </div>

                {autoCheck ? (
                  <div
                    className={`rounded-xl border p-4 text-sm ${
                      autoCheck.canGenerate
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-red-200 bg-red-50 text-red-900"
                    }`}
                  >
                    <p className="font-semibold">{autoCheck.message}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                      {autoCheck.breakdown.map((b) => (
                        <div key={b.difficulty} className="rounded-lg bg-white/80 p-2 border border-black/5">
                          <p className="font-semibold">{b.label}</p>
                          <p>
                            Cần: <strong>{b.required}</strong> • Có: <strong>{b.available}</strong>
                          </p>
                          {b.deficit > 0 ? (
                            <p className="text-red-700 font-semibold">Thiếu {b.deficit} câu</p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase text-slate-500">
                      Ngân hàng môn đang chọn ({filteredBank.length})
                    </span>
                    <Input
                      placeholder="Lọc nhanh..."
                      value={manualSearch}
                      onChange={(e) => setManualSearch(e.target.value)}
                      className="h-8 text-xs max-w-[180px]"
                    />
                  </div>
                  <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                    {filteredBank.map((q) => (
                      <div
                        key={q.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="line-clamp-2 font-medium text-slate-900">{q.content}</p>
                          <p className="mt-1 text-slate-500">
                            {QUESTION_TYPE_LABELS[q.questionType]} • {DIFFICULTY_LABELS[q.difficulty]} • {q.chapter || "Chung"}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addQuestionFromBank(q)}
                        >
                          <Plus className="h-3.5 w-3.5" /> Thêm
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200 p-3">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Câu hỏi đã chọn vào đề ({selectedQuestions.length})
                  </span>
                  <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                    {selectedQuestions.map((item, idx) => (
                      <div
                        key={`${item.questionId}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900">
                            Câu {idx + 1}:{" "}
                            <span className="font-normal">{item.snapshot.content.slice(0, 80)}...</span>
                          </p>
                          <p className="text-slate-500">
                            {QUESTION_TYPE_LABELS[item.snapshot.questionType]}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="number"
                            step="0.05"
                            min="0.1"
                            value={item.points}
                            onChange={(e) =>
                              setSelectedQuestions((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, points: Number(e.target.value) } : x
                                )
                              )
                            }
                            className="w-16 rounded border border-slate-200 bg-white px-2 py-1 text-right"
                            title="Điểm câu"
                          />
                          <button type="button" onClick={() => moveQuestion(idx, -1)} className="p-1 text-slate-500 hover:text-slate-900">
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => moveQuestion(idx, 1)} className="p-1 text-slate-500 hover:text-slate-900">
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedQuestions((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Step 4: Configuration */}
      {step === 3 && (
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Bước 4: Thiết lập cấu hình & Thời gian</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Công bố kết quả" value={resultPolicy} onChange={(e) => setResultPolicy(e.target.value)}>
              <option value="IMMEDIATE">Ngay sau khi nộp bài</option>
              <option value="AFTER_EXAM_END">Sau khi kỳ thi kết thúc</option>
              <option value="AFTER_MANUAL_GRADING">Sau khi chấm xong câu tự luận</option>
              <option value="HIDDEN">Ẩn điểm với học sinh</option>
            </Select>
            <Select
              label="Quyền xem lại bài thi"
              value={answerReviewPolicy}
              onChange={(e) => setAnswerReviewPolicy(e.target.value)}
            >
              <option value="NONE">Không cho xem lại</option>
              <option value="SELECTED_ONLY">Chỉ xem câu hỏi & đáp án đã chọn</option>
              <option value="WITH_CORRECT_ANSWER">Xem kèm đáp án đúng</option>
              <option value="WITH_EXPLANATION">Xem đáp án đúng & lời giải chi tiết</option>
            </Select>
            <Select label="Chế độ truy cập" value={accessMode} onChange={(e) => setAccessMode(e.target.value)}>
              <option value="PUBLIC">Công khai cho toàn bộ học sinh</option>
              <option value="ASSIGNED">Chỉ học sinh / lớp được gán quyền</option>
              <option value="ACCESS_CODE">Yêu cầu nhập Mã dự thi</option>
            </Select>
            <Select
              label="Chính sách khi thí sinh vào thi muộn"
              value={lateJoinPolicy}
              onChange={(e) => setLateJoinPolicy(e.target.value)}
            >
              <option value="CLAMP_TO_END">Làm đến hết giờ đóng đề (cắt theo thời hạn chung)</option>
              <option value="FULL_DURATION_CAPPED">Cấp tối đa thời lượng làm bài nhưng không quá giờ đóng</option>
            </Select>
            <Input
              label="Thời gian mở đề (tuỳ chọn)"
              type="datetime-local"
              value={examStartAt}
              onChange={(e) => setExamStartAt(e.target.value)}
            />
            <Input
              label="Hạn đóng đề (tuỳ chọn)"
              type="datetime-local"
              value={examEndAt}
              onChange={(e) => setExamEndAt(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-2 text-sm text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
              />
              Trộn thứ tự câu hỏi (giữ nguyên nhóm ngữ liệu chung)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
              />
              Trộn thứ tự phương án đáp án
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showQuestionPoints}
                onChange={(e) => setShowQuestionPoints(e.target.checked)}
              />
              Hiển thị điểm từng câu trong phòng thi
            </label>
          </div>
        </Card>
      )}

      {/* Step 5: Student Preview */}
      {step === 4 && (
        <Card className="p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Bước 5: Xem trước đề thi ({selectedQuestions.length} câu)
              </h2>
              <p className="text-xs text-slate-500">
                {title || "(Chưa đặt tên đề)"} • {durationMinutes} phút • {sumSelectedPoints} điểm
              </p>
            </div>
            <Badge tone="info">
              <Eye className="h-3.5 w-3.5" /> Chế độ xem trước
            </Badge>
          </div>
          {selectedQuestions.length === 0 ? (
            <p className="text-sm text-amber-700">Chưa có câu hỏi nào trong đề thi.</p>
          ) : (
            <div className="space-y-4">
              {selectedQuestions.map((q, idx) => (
                <div key={`${q.questionId}-${idx}`} className="rounded-xl border border-slate-200 p-4">
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-bold text-slate-900">
                      Câu {idx + 1} ({q.points} điểm)
                    </span>
                    <span>{QUESTION_TYPE_LABELS[q.snapshot.questionType]}</span>
                  </div>
                  <RichContent
                    content={q.snapshot.content}
                    media={q.snapshot.media}
                    codeSnippet={q.snapshot.codeSnippet}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Step 6: Validate & Publish */}
      {step === 5 && (
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Bước 6: Kiểm tra & Xuất bản</h2>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              {title.trim() ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-red-600" />
              )}
              <span>Tên đề thi: {title || "Chưa nhập"}</span>
            </div>
            <div className="flex items-center gap-2">
              {selectedQuestions.length > 0 ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-red-600" />
              )}
              <span>Số lượng câu hỏi: {selectedQuestions.length} câu (Tổng {sumSelectedPoints} điểm)</span>
            </div>
            <div className="flex items-center gap-2">
              {durationMinutes > 0 ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-red-600" />
              )}
              <span>Thời lượng làm bài: {durationMinutes} phút</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-4">
            <Button variant="outline" onClick={() => saveExam(false)} loading={saving}>
              <Save className="h-4 w-4" /> Lưu bản nháp
            </Button>
            <Button onClick={() => saveExam(true)} loading={saving}>
              <Rocket className="h-4 w-4" /> Xuất bản đề thi ngay
            </Button>
          </div>
        </Card>
      )}

      {/* Step navigation */}
      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          ← Bước trước
        </Button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={() => saveExam(false)} loading={saving}>
            <Save className="h-4 w-4" /> Lưu nháp nhanh
          </Button>
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
              Bước tiếp theo →
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

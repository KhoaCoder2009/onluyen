"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Save, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { Card } from "@/components/ui/Surface";
import { RichContent } from "@/components/shared/RichContent";
import { useToast } from "@/components/ui/Toast";
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type ChoiceOption,
  type DifficultyLevel,
  type MediaAttachment,
  type QuestionType,
  type TrueFalseStatement,
} from "@/lib/types";

interface SubjectOpt {
  id: string;
  name: string;
}

interface BankOpt {
  id: string;
  name: string;
  subjectId: string;
}

export function QuestionEditorForm({
  questionId,
}: {
  questionId?: string;
}) {
  const router = useRouter();
  const toast = useToast();

  const [subjects, setSubjects] = useState<SubjectOpt[]>([]);
  const [banks, setBanks] = useState<BankOpt[]>([]);
  const [loading, setLoading] = useState(Boolean(questionId));
  const [saving, setSaving] = useState(false);

  const [subjectId, setSubjectId] = useState("");
  const [questionBankId, setQuestionBankId] = useState("");
  const [grade, setGrade] = useState("12");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [questionType, setQuestionType] = useState<QuestionType>("SINGLE_CHOICE");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("RECOGNITION");
  const [content, setContent] = useState("");
  const [defaultPoints, setDefaultPoints] = useState(1);
  const [explanation, setExplanation] = useState("");
  const [groupKey, setGroupKey] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "DRAFT">("ACTIVE");
  const [media, setMedia] = useState<MediaAttachment[]>([]);

  // Code snippet
  const [hasCode, setHasCode] = useState(false);
  const [codeLanguage, setCodeLanguage] = useState("cpp");
  const [codeValue, setCodeValue] = useState("");

  // Choice options (SINGLE_CHOICE / MULTIPLE_CHOICE)
  const [choiceOptions, setChoiceOptions] = useState<ChoiceOption[]>([
    { id: "A", label: "A", text: "" },
    { id: "B", label: "B", text: "" },
    { id: "C", label: "C", text: "" },
    { id: "D", label: "D", text: "" },
  ]);
  const [singleCorrect, setSingleCorrect] = useState("A");
  const [multiCorrect, setMultiCorrect] = useState<string[]>(["A"]);
  const [multiPartial, setMultiPartial] = useState(true);

  // TRUE_FALSE
  const [tfStatements, setTfStatements] = useState<TrueFalseStatement[]>([
    { id: "a", label: "a", text: "" },
    { id: "b", label: "b", text: "" },
    { id: "c", label: "c", text: "" },
    { id: "d", label: "d", text: "" },
  ]);
  const [tfAnswers, setTfAnswers] = useState<Record<string, boolean>>({
    a: true,
    b: false,
    c: true,
    d: false,
  });
  const [tfMode, setTfMode] = useState<"VIETNAM_STANDARD" | "PER_STATEMENT" | "ALL_OR_NOTHING">(
    "VIETNAM_STANDARD"
  );

  // SHORT_ANSWER
  const [shortAccepted, setShortAccepted] = useState("");
  const [shortIsNumeric, setShortIsNumeric] = useState(false);
  const [shortTolerance, setShortTolerance] = useState("0.01");
  const [shortCaseSensitive, setShortCaseSensitive] = useState(false);

  // FILL_IN_BLANK
  const [fillBlanks, setFillBlanks] = useState<{ id: string; accepted: string }[]>([
    { id: "1", accepted: "" },
    { id: "2", accepted: "" },
  ]);

  // MATCHING
  const [matchPairs, setMatchPairs] = useState<{ leftText: string; rightText: string }[]>([
    { leftText: "", rightText: "" },
    { leftText: "", rightText: "" },
    { leftText: "", rightText: "" },
  ]);

  // ESSAY
  const [essayRubric, setEssayRubric] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/subjects").then((r) => r.json()),
      fetch("/api/admin/question-banks").then((r) => r.json()),
    ]).then(([sData, bData]) => {
      const sList: SubjectOpt[] = sData.subjects || [];
      setSubjects(sList);
      setBanks(bData.banks || []);
      if (!questionId && sList.length > 0) {
        setSubjectId(sList[0].id);
      }
    });
  }, [questionId]);

  useEffect(() => {
    if (!questionId) return;
    fetch(`/api/admin/questions/${questionId}`)
      .then((r) => r.json())
      .then((d) => {
        const q = d.question;
        if (!q) return;
        setSubjectId(q.subjectId);
        setQuestionBankId(q.questionBankId || "");
        setGrade(q.grade || "12");
        setChapter(q.chapter || "");
        setTopic(q.topic || "");
        setQuestionType(q.questionType);
        setDifficulty(q.difficulty);
        setContent(q.content || "");
        setDefaultPoints(q.defaultPoints || 1);
        setExplanation(q.explanation || "");
        setGroupKey(q.groupKey || "");
        setStatus(q.status === "DRAFT" ? "DRAFT" : "ACTIVE");
        setMedia(Array.isArray(q.media) ? q.media : []);
        if (q.codeSnippet) {
          setHasCode(true);
          setCodeLanguage(q.codeSnippet.language || "cpp");
          setCodeValue(q.codeSnippet.code || "");
        }

        if (q.questionType === "SINGLE_CHOICE" || q.questionType === "MULTIPLE_CHOICE") {
          if (Array.isArray(q.options)) setChoiceOptions(q.options);
          if (q.questionType === "SINGLE_CHOICE" && typeof q.correctAnswer === "string") {
            setSingleCorrect(q.correctAnswer);
          }
          if (q.questionType === "MULTIPLE_CHOICE" && Array.isArray(q.correctAnswer)) {
            setMultiCorrect(q.correctAnswer);
            setMultiPartial(q.gradingConfig?.mode !== "ALL_OR_NOTHING");
          }
        } else if (q.questionType === "TRUE_FALSE") {
          if (Array.isArray(q.options)) setTfStatements(q.options);
          if (q.correctAnswer && typeof q.correctAnswer === "object") {
            setTfAnswers(q.correctAnswer);
          }
          if (q.gradingConfig?.mode) setTfMode(q.gradingConfig.mode);
        } else if (q.questionType === "SHORT_ANSWER") {
          const list = Array.isArray(q.correctAnswer)
            ? q.correctAnswer
            : typeof q.correctAnswer === "string"
              ? [q.correctAnswer]
              : [];
          setShortAccepted(list.join(" | "));
          setShortIsNumeric(Boolean(q.gradingConfig?.isNumeric));
          setShortTolerance(String(q.gradingConfig?.tolerance ?? "0.01"));
          setShortCaseSensitive(Boolean(q.gradingConfig?.caseSensitive));
        } else if (q.questionType === "FILL_IN_BLANK") {
          const ansMap = (q.correctAnswer || {}) as Record<string, string[]>;
          const list = Object.entries(ansMap).map(([id, vals]) => ({
            id,
            accepted: Array.isArray(vals) ? vals.join("; ") : String(vals),
          }));
          if (list.length > 0) setFillBlanks(list);
        } else if (q.questionType === "MATCHING") {
          const left = q.options?.left || [];
          const right = q.options?.right || [];
          const pairs = (q.correctAnswer || {}) as Record<string, string>;
          const rightMap = new Map(right.map((r: { id: string; text: string }) => [r.id, r.text]));
          setMatchPairs(
            left.map((l: { id: string; text: string }) => ({
              leftText: l.text,
              rightText: String(rightMap.get(pairs[l.id]) ?? ""),
            }))
          );
        } else if (q.questionType === "ESSAY") {
          setEssayRubric(q.gradingConfig?.rubric || "");
        }
      })
      .finally(() => setLoading(false));
  }, [questionId]);

  const handleImageUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Tải ảnh lên thất bại", data.error);
      return;
    }
    setMedia((prev) => [...prev, { url: data.url, caption: "", alt: file.name }]);
    toast.success("Đã đính kèm hình ảnh");
  };

  const buildPayload = () => {
    let options: unknown = null;
    let correctAnswer: unknown = null;
    let gradingConfig: unknown = null;

    if (questionType === "SINGLE_CHOICE") {
      options = choiceOptions;
      correctAnswer = singleCorrect;
    } else if (questionType === "MULTIPLE_CHOICE") {
      options = choiceOptions;
      correctAnswer = multiCorrect;
      gradingConfig = { mode: multiPartial ? "PARTIAL" : "ALL_OR_NOTHING" };
    } else if (questionType === "TRUE_FALSE") {
      options = tfStatements;
      correctAnswer = tfAnswers;
      gradingConfig = { mode: tfMode };
    } else if (questionType === "SHORT_ANSWER") {
      correctAnswer = shortAccepted
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
      gradingConfig = {
        isNumeric: shortIsNumeric,
        tolerance: shortIsNumeric ? Number(shortTolerance) || 0 : undefined,
        caseSensitive: shortCaseSensitive,
        trimWhitespace: true,
        collapseSpaces: true,
      };
    } else if (questionType === "FILL_IN_BLANK") {
      const blankIds = fillBlanks.map((b) => b.id);
      options = { blankIds };
      const ans: Record<string, string[]> = {};
      for (const b of fillBlanks) {
        ans[b.id] = b.accepted
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean);
      }
      correctAnswer = ans;
      gradingConfig = { mode: "PARTIAL" };
    } else if (questionType === "MATCHING") {
      const left = matchPairs.map((p, i) => ({ id: `L${i + 1}`, text: p.leftText }));
      const right = matchPairs.map((p, i) => ({ id: `R${i + 1}`, text: p.rightText }));
      const pairs: Record<string, string> = {};
      matchPairs.forEach((_, i) => {
        pairs[`L${i + 1}`] = `R${i + 1}`;
      });
      options = { left, right };
      correctAnswer = pairs;
      gradingConfig = { mode: "PARTIAL" };
    } else if (questionType === "ESSAY") {
      options = null;
      correctAnswer = null;
      gradingConfig = { rubric: essayRubric };
    }

    return {
      subjectId,
      questionBankId: questionBankId || null,
      grade,
      chapter,
      topic,
      questionType,
      difficulty,
      content,
      media,
      codeSnippet: hasCode && codeValue.trim() ? { language: codeLanguage, code: codeValue } : null,
      options,
      correctAnswer,
      gradingConfig,
      explanation: explanation || null,
      defaultPoints: Number(defaultPoints) || 1,
      groupKey: groupKey || null,
      status,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = buildPayload();
      const url = questionId ? `/api/admin/questions/${questionId}` : "/api/admin/questions";
      const method = questionId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Không thể lưu câu hỏi", data.error);
        return;
      }
      toast.success(questionId ? "Đã cập nhật câu hỏi" : "Đã tạo câu hỏi mới");
      router.push("/admin/questions");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const filteredBanks = banks.filter((b) => !subjectId || b.subjectId === subjectId);

  if (loading) {
    return <Card className="p-8 text-sm text-slate-500">Đang tải dữ liệu câu hỏi...</Card>;
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        <Card className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Phân loại câu hỏi</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Môn học" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} required>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select
              label="Ngân hàng câu hỏi"
              value={questionBankId}
              onChange={(e) => setQuestionBankId(e.target.value)}
            >
              <option value="">-- Không gắn ngân hàng cụ thể --</option>
              {filteredBanks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
            <Select label="Khối lớp" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="10">Khối 10</option>
              <option value="11">Khối 11</option>
              <option value="12">Khối 12</option>
            </Select>
            <Select
              label="Mức độ nhận thức"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
            >
              {Object.entries(DIFFICULTY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </Select>
            <Input
              label="Chương"
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              placeholder="VD: Chương 1"
            />
            <Input
              label="Chủ đề"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="VD: Cực trị hàm số"
            />
            <Select
              label="Dạng câu hỏi"
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value as QuestionType)}
            >
              {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Điểm mặc định"
                type="number"
                step="0.05"
                min="0.1"
                value={defaultPoints}
                onChange={(e) => setDefaultPoints(Number(e.target.value))}
              />
              <Select
                label="Trạng thái"
                value={status}
                onChange={(e) => setStatus(e.target.value as "ACTIVE" | "DRAFT")}
              >
                <option value="ACTIVE">Đang dùng</option>
                <option value="DRAFT">Bản nháp</option>
              </Select>
            </div>
          </div>

          <Input
            label="Mã nhóm ngữ liệu chung (tuỳ chọn)"
            value={groupKey}
            onChange={(e) => setGroupKey(e.target.value)}
            hint="Các câu có cùng mã nhóm sẽ không bị tách rời khi trộn thứ tự câu hỏi."
            placeholder="VD: READ_PASSAGE_01"
          />
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Nội dung & Công thức</h2>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Phân số", tex: "$\\frac{a}{b}$" },
                { label: "Căn", tex: "$\\sqrt{x}$" },
                { label: "Tích phân", tex: "$\\int_a^b f(x)\\,dx$" },
                { label: "Ô trống", tex: "{{1}}" },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setContent((c) => `${c} ${s.tex}`.trim())}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  + {s.label}
                </button>
              ))}
            </div>
          </div>

          <Textarea
            label="Đề bài (hỗ trợ KaTeX $...$ và $$...$$)"
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />

          {/* Image attachments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Hình ảnh / Sơ đồ đính kèm</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                Tải ảnh lên
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageUpload(f);
                  }}
                />
              </label>
            </div>
            {media.map((m, idx) => (
              <div key={idx} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2">
                <img src={m.url} alt="" className="h-12 w-12 rounded object-contain bg-slate-50" />
                <Input
                  placeholder="Chú thích hình ảnh (tuỳ chọn)"
                  value={m.caption || ""}
                  onChange={(e) =>
                    setMedia((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, caption: e.target.value } : x))
                    )
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setMedia((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </div>
            ))}
          </div>

          {/* Code snippet toggle */}
          <div className="border-t border-slate-100 pt-3">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasCode}
                onChange={(e) => setHasCode(e.target.checked)}
                className="h-4 w-4 accent-[var(--brand-primary)]"
              />
              Đính kèm đoạn mã lập trình (Tin học: C++, Python...)
            </label>
            {hasCode ? (
              <div className="mt-3 space-y-2">
                <Select
                  label="Ngôn ngữ"
                  value={codeLanguage}
                  onChange={(e) => setCodeLanguage(e.target.value)}
                >
                  <option value="cpp">C++</option>
                  <option value="python">Python</option>
                  <option value="javascript">JavaScript</option>
                  <option value="sql">SQL</option>
                </Select>
                <Textarea
                  label="Mã nguồn"
                  rows={5}
                  className="font-mono-code text-xs"
                  value={codeValue}
                  onChange={(e) => setCodeValue(e.target.value)}
                />
              </div>
            ) : null}
          </div>
        </Card>

        {/* Answer Configuration per Question Type */}
        <Card className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Cấu hình phương án & Đáp án chuẩn
          </h2>

          {(questionType === "SINGLE_CHOICE" || questionType === "MULTIPLE_CHOICE") && (
            <div className="space-y-3">
              {choiceOptions.map((opt, idx) => (
                <div key={opt.id} className="flex items-center gap-2.5">
                  {questionType === "SINGLE_CHOICE" ? (
                    <input
                      type="radio"
                      name="single_correct"
                      checked={singleCorrect === opt.id}
                      onChange={() => setSingleCorrect(opt.id)}
                      className="h-4 w-4 accent-[var(--brand-primary)]"
                      title="Đặt làm đáp án đúng"
                    />
                  ) : (
                    <input
                      type="checkbox"
                      checked={multiCorrect.includes(opt.id)}
                      onChange={(e) => {
                        setMultiCorrect((prev) =>
                          e.target.checked
                            ? [...prev, opt.id]
                            : prev.filter((x) => x !== opt.id)
                        );
                      }}
                      className="h-4 w-4 accent-[var(--brand-primary)]"
                    />
                  )}
                  <span className="w-6 text-sm font-bold text-slate-700">{opt.id}.</span>
                  <Input
                    value={opt.text}
                    onChange={(e) =>
                      setChoiceOptions((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x))
                      )
                    }
                    placeholder={`Nội dung đáp án ${opt.id}`}
                    required
                  />
                </div>
              ))}
              {questionType === "MULTIPLE_CHOICE" ? (
                <label className="flex items-center gap-2 text-xs text-slate-600 pt-1">
                  <input
                    type="checkbox"
                    checked={multiPartial}
                    onChange={(e) => setMultiPartial(e.target.checked)}
                    className="h-4 w-4 accent-[var(--brand-primary)]"
                  />
                  Cho phép chấm điểm thành phần khi chọn đúng một phần
                </label>
              ) : null}
            </div>
          )}

          {questionType === "TRUE_FALSE" && (
            <div className="space-y-3">
              <Select
                label="Quy tắc chấm câu Đúng / Sai"
                value={tfMode}
                onChange={(e) =>
                  setTfMode(
                    e.target.value as "VIETNAM_STANDARD" | "PER_STATEMENT" | "ALL_OR_NOTHING"
                  )
                }
              >
                <option value="VIETNAM_STANDARD">Chuẩn THPT mới (1 ý: 10%, 2 ý: 25%, 3 ý: 50%, 4 ý: 100%)</option>
                <option value="PER_STATEMENT">Chia đều điểm cho từng ý</option>
                <option value="ALL_OR_NOTHING">Phải đúng toàn bộ mới có điểm</option>
              </Select>
              {tfStatements.map((st, idx) => (
                <div key={st.id} className="flex items-center gap-2">
                  <span className="w-6 text-sm font-bold text-slate-700">{st.label})</span>
                  <Input
                    value={st.text}
                    onChange={(e) =>
                      setTfStatements((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x))
                      )
                    }
                    placeholder={`Nhận định ${st.label}`}
                    required
                  />
                  <select
                    value={tfAnswers[st.id] ? "true" : "false"}
                    onChange={(e) =>
                      setTfAnswers((prev) => ({ ...prev, [st.id]: e.target.value === "true" }))
                    }
                    className="h-10 rounded-lg border border-slate-200 px-2.5 text-sm font-medium"
                  >
                    <option value="true">Đúng</option>
                    <option value="false">Sai</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          {questionType === "SHORT_ANSWER" && (
            <div className="space-y-3">
              <Input
                label="Các đáp án chuẩn chấp nhận (cách nhau bởi dấu | )"
                value={shortAccepted}
                onChange={(e) => setShortAccepted(e.target.value)}
                placeholder="VD: 3.14 | 3,14"
                required
              />
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={shortIsNumeric}
                    onChange={(e) => setShortIsNumeric(e.target.checked)}
                  />
                  So sánh theo giá trị số (hỗ trợ sai số)
                </label>
                {shortIsNumeric ? (
                  <Input
                    label="Sai số cho phép (±)"
                    value={shortTolerance}
                    onChange={(e) => setShortTolerance(e.target.value)}
                    className="w-36"
                  />
                ) : (
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={shortCaseSensitive}
                      onChange={(e) => setShortCaseSensitive(e.target.checked)}
                    />
                    Phân biệt chữ HOA / thường
                  </label>
                )}
              </div>
            </div>
          )}

          {questionType === "FILL_IN_BLANK" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Sử dụng ký hiệu {"{{1}}"}, {"{{2}}"} trong nội dung đề bài cho từng ô trống.
              </p>
              {fillBlanks.map((b, idx) => (
                <div key={b.id} className="flex items-center gap-2">
                  <span className="w-16 text-xs font-semibold text-slate-600">Ô {"{{" + b.id + "}}"}</span>
                  <Input
                    value={b.accepted}
                    onChange={(e) =>
                      setFillBlanks((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, accepted: e.target.value } : x))
                      )
                    }
                    placeholder="Đáp án chấp nhận (cách nhau dấu ; )"
                    required
                  />
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setFillBlanks((prev) => [...prev, { id: String(prev.length + 1), accepted: "" }])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Thêm ô trống
              </Button>
            </div>
          )}

          {questionType === "MATCHING" && (
            <div className="space-y-3">
              {matchPairs.map((pair, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2">
                  <Input
                    value={pair.leftText}
                    onChange={(e) =>
                      setMatchPairs((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, leftText: e.target.value } : x))
                      )
                    }
                    placeholder={`Vế trái ${idx + 1}`}
                    required
                  />
                  <Input
                    value={pair.rightText}
                    onChange={(e) =>
                      setMatchPairs((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, rightText: e.target.value } : x))
                      )
                    }
                    placeholder={`Vế phải tương ứng ${idx + 1}`}
                    required
                  />
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMatchPairs((prev) => [...prev, { leftText: "", rightText: "" }])}
              >
                <Plus className="h-3.5 w-3.5" /> Thêm cặp ghép
              </Button>
            </div>
          )}

          {questionType === "ESSAY" && (
            <Textarea
              label="Hướng dẫn chấm / Tiêu chí tự luận (dành cho giám khảo)"
              value={essayRubric}
              onChange={(e) => setEssayRubric(e.target.value)}
              placeholder="Ghi rõ thang điểm thành phần khi chấm thủ công..."
            />
          )}

          <Textarea
            label="Lời giải chi tiết (hiển thị sau khi thi nếu chính sách cho phép)"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
          />
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Quay lại
          </Button>
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" />
            {questionId ? "Lưu thay đổi" : "Lưu câu hỏi"}
          </Button>
        </div>
      </div>

      {/* Live Preview Panel */}
      <div className="lg:col-span-5">
        <div className="sticky top-24">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-sm font-semibold text-slate-900">Xem trước hiển thị học sinh</span>
              <span className="text-xs text-slate-500">{QUESTION_TYPE_LABELS[questionType]}</span>
            </div>
            <RichContent
              content={content || "*Nhập nội dung câu hỏi để xem trước công thức và định dạng...*"}
              media={media}
              codeSnippet={hasCode && codeValue ? { language: codeLanguage, code: codeValue } : null}
            />
          </Card>
        </div>
      </div>
    </form>
  );
}

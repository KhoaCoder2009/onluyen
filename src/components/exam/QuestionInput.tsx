"use client";

import React from "react";
import { RichContent } from "@/components/shared/RichContent";
import type {
  AnswerData,
  ChoiceOption,
  MatchingOptions,
  StudentExamQuestion,
  TrueFalseStatement,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export function QuestionInput({
  question,
  value,
  onChange,
}: {
  question: StudentExamQuestion;
  value: AnswerData | null;
  onChange: (next: AnswerData, immediate: boolean) => void;
}) {
  if (question.questionType === "SINGLE_CHOICE") {
    const opts = Array.isArray(question.options) ? (question.options as ChoiceOption[]) : [];
    const selected = (value as { selectedOptionId?: string | null } | null)?.selectedOptionId ?? null;

    return (
      <div className="space-y-2.5" role="radiogroup" aria-label="Chọn một đáp án">
        {opts.map((opt, idx) => {
          const isChecked = selected === opt.id;
          const letter = opt.label || String.fromCharCode(65 + idx);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ selectedOptionId: opt.id }, true)}
              className={cn(
                "flex w-full items-start gap-3.5 rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                isChecked
                  ? "border-[var(--brand-primary)] bg-[#F5F2FF]"
                  : "border-[#ECE8F2] bg-white hover:border-[#DCD5EA] hover:bg-[#F7F7FC]"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors",
                  isChecked
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "border-[#DCD5EA] bg-[#F7F7FC] text-[#55576A]"
                )}
              >
                {letter}
              </span>
              <div className="min-w-0 flex-1 pt-0.5 text-sm sm:text-base text-[#303247]">
                <RichContent content={opt.text} />
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  if (question.questionType === "MULTIPLE_CHOICE") {
    const opts = Array.isArray(question.options) ? (question.options as ChoiceOption[]) : [];
    const selected = new Set(
      (value as { selectedOptionIds?: string[] } | null)?.selectedOptionIds ?? []
    );

    const toggle = (id: string) => {
      const next = new Set(selected);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      onChange({ selectedOptionIds: Array.from(next) }, true);
    };

    return (
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-[#6E7085]">
          Có thể chọn nhiều phương án trả lời.
        </p>
        {opts.map((opt, idx) => {
          const isChecked = selected.has(opt.id);
          const letter = opt.label || String.fromCharCode(65 + idx);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => toggle(opt.id)}
              className={cn(
                "flex w-full items-start gap-3.5 rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                isChecked
                  ? "border-[var(--brand-primary)] bg-[#F5F2FF]"
                  : "border-[#ECE8F2] bg-white hover:border-[#DCD5EA] hover:bg-[#F7F7FC]"
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-bold mt-0.5",
                  isChecked
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "border-[#DCD5EA] bg-[#F7F7FC] text-[#55576A]"
                )}
              >
                {isChecked ? "✓" : letter}
              </span>
              <div className="min-w-0 flex-1 text-sm sm:text-base text-[#303247]">
                <RichContent content={opt.text} />
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  if (question.questionType === "TRUE_FALSE") {
    const statements = Array.isArray(question.options)
      ? (question.options as TrueFalseStatement[])
      : [];
    const currentMap = (value as { statements?: Record<string, boolean | null> } | null)?.statements ?? {};

    const setStatement = (id: string, val: boolean) => {
      onChange(
        {
          statements: {
            ...currentMap,
            [id]: val,
          },
        },
        true
      );
    };

    return (
      <div className="space-y-3">
        <p className="text-xs font-semibold text-[#6E7085]">
          Chọn Đúng hoặc Sai cho từng nhận định bên dưới:
        </p>
        <div className="overflow-hidden rounded-xl border border-[#ECE8F2] divide-y divide-[#ECE8F2]">
          {statements.map((st) => {
            const cur = currentMap[st.id];
            return (
              <div
                key={st.id}
                className="flex flex-col gap-3 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5 text-sm sm:text-base min-w-0 flex-1 text-[#303247]">
                  <span className="font-bold text-[#303247] shrink-0">{st.label})</span>
                  <div className="min-w-0 flex-1">
                    <RichContent content={st.text} />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStatement(st.id, true)}
                    className={cn(
                      "rounded-lg border px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      cur === true
                        ? "border-[#56B98C] bg-[#56B98C] text-white"
                        : "border-[#ECE8F2] bg-white text-[#55576A] hover:bg-[#F7F7FC]"
                    )}
                  >
                    Đúng
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatement(st.id, false)}
                    className={cn(
                      "rounded-lg border px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      cur === false
                        ? "border-[#E97880] bg-[#E97880] text-white"
                        : "border-[#ECE8F2] bg-white text-[#55576A] hover:bg-[#F7F7FC]"
                    )}
                  >
                    Sai
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (question.questionType === "SHORT_ANSWER") {
    const text = (value as { text?: string } | null)?.text ?? "";
    return (
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[#6E7085]">
          Nhập câu trả lời ngắn của bạn (hỗ trợ số nguyên, thập phân hoặc biểu thức ngắn):
        </label>
        <input
          type="text"
          value={text}
          onChange={(e) => onChange({ text: e.target.value }, false)}
          placeholder="Nhập đáp án..."
          className="h-11 w-full max-w-md rounded-xl border border-[#DCD5EA] bg-white px-4 text-base font-medium text-[#303247] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[#E9E2FF]"
        />
      </div>
    );
  }

  if (question.questionType === "FILL_IN_BLANK") {
    const blankIds =
      question.options && typeof question.options === "object" && "blankIds" in question.options
        ? (question.options as { blankIds: string[] }).blankIds
        : ["1"];
    const currentBlanks = (value as { blanks?: Record<string, string> } | null)?.blanks ?? {};

    return (
      <div className="space-y-3">
        <p className="text-xs font-semibold text-[#6E7085]">
          Điền nội dung thích hợp tương ứng với các vị trí ô trống trong đề bài:
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {blankIds.map((bid) => (
            <div key={bid} className="flex items-center gap-2.5 rounded-xl border border-[#ECE8F2] bg-white p-3">
              <span className="rounded-lg bg-[#F7F7FC] px-2.5 py-1 text-xs font-bold text-[#303247] shrink-0 border border-[#ECE8F2]">
                Ô {"{{" + bid + "}}"}
              </span>
              <input
                type="text"
                value={currentBlanks[bid] ?? ""}
                onChange={(e) =>
                  onChange(
                    {
                      blanks: {
                        ...currentBlanks,
                        [bid]: e.target.value,
                      },
                    },
                    false
                  )
                }
                placeholder={`Nhập ô ${bid}...`}
                className="h-9 w-full rounded-lg border border-[#ECE8F2] px-3 text-sm text-[#303247] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[#E9E2FF]"
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (question.questionType === "MATCHING") {
    const m = (question.options as MatchingOptions) || { left: [], right: [] };
    const currentPairs = (value as { pairs?: Record<string, string> } | null)?.pairs ?? {};

    return (
      <div className="space-y-3">
        <p className="text-xs font-semibold text-[#6E7085]">
          Chọn phương án ở cột phải tương ứng với mỗi mục ở cột trái:
        </p>
        <div className="space-y-2.5">
          {m.left.map((leftItem, idx) => (
            <div
              key={leftItem.id}
              className="grid gap-3 rounded-xl border border-[#ECE8F2] bg-white p-3.5 sm:grid-cols-2 sm:items-center"
            >
              <div className="flex items-start gap-2 text-sm text-[#303247]">
                <span className="font-bold text-[#303247]">{idx + 1}.</span>
                <RichContent content={leftItem.text} />
              </div>
              <select
                value={currentPairs[leftItem.id] ?? ""}
                onChange={(e) =>
                  onChange(
                    {
                      pairs: {
                        ...currentPairs,
                        [leftItem.id]: e.target.value,
                      },
                    },
                    true
                  )
                }
                className="h-10 w-full rounded-xl border border-[#DCD5EA] bg-white px-3 text-sm text-[#303247] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[#E9E2FF]"
              >
                <option value="">-- Chọn đáp án ghép nối --</option>
                {m.right.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.text.replace(/\$/g, "")}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ESSAY
  const essayText = (value as { text?: string } | null)?.text ?? "";
  const wordCount = essayText.trim() ? essayText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs font-medium text-[#6E7085]">
        <span>Trình bày bài làm tự luận của bạn:</span>
        <span className="tabular-nums font-semibold">{wordCount} từ</span>
      </div>
      <textarea
        rows={9}
        value={essayText}
        onChange={(e) => onChange({ text: e.target.value }, false)}
        placeholder="Nhập lời giải chi tiết hoặc bài viết tự luận tại đây..."
        className="w-full rounded-xl border border-[#DCD5EA] bg-white p-4 text-sm sm:text-base leading-relaxed text-[#303247] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[#E9E2FF]"
      />
    </div>
  );
}

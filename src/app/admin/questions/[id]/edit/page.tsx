"use client";

import React, { use } from "react";
import { QuestionEditorForm } from "@/components/admin/QuestionEditorForm";

export default function EditQuestionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Chỉnh sửa câu hỏi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Các đề thi đã phát hành trước đó vẫn giữ nguyên bản chụp câu hỏi tại thời điểm xuất bản.
        </p>
      </div>
      <QuestionEditorForm questionId={id} />
    </div>
  );
}

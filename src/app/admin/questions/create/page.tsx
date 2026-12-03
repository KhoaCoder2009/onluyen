"use client";

import React from "react";
import { QuestionEditorForm } from "@/components/admin/QuestionEditorForm";

export default function CreateQuestionPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Tạo câu hỏi mới</h1>
        <p className="mt-1 text-sm text-slate-600">
          Soạn thảo câu hỏi hỗ trợ công thức KaTeX, hình ảnh, mã nguồn và đáp án chuẩn.
        </p>
      </div>
      <QuestionEditorForm />
    </div>
  );
}

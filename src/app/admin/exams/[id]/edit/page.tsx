"use client";

import React, { use } from "react";
import { ExamBuilderWizard } from "@/components/admin/ExamBuilderWizard";

export default function EditExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Chỉnh sửa Đề thi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Cập nhật cấu trúc, danh sách câu hỏi, thời hạn mở đề và chính sách công bố.
        </p>
      </div>
      <ExamBuilderWizard examId={id} />
    </div>
  );
}

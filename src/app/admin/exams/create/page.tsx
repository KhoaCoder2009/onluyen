"use client";

import React from "react";
import { ExamBuilderWizard } from "@/components/admin/ExamBuilderWizard";

export default function CreateExamPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Trình tạo Đề thi mới</h1>
        <p className="mt-1 text-sm text-slate-600">
          Thiết kế đề thi thủ công hoặc tự động sinh từ ngân hàng câu hỏi theo chuẩn phân hóa.
        </p>
      </div>
      <ExamBuilderWizard />
    </div>
  );
}

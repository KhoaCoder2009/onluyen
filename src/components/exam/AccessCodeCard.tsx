"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";

export function AccessCodeCard({ className }: { className?: string }) {
  const router = useRouter();
  const [accessCode, setAccessCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = accessCode.trim();
    if (!trimmed) {
      setFeedback({
        type: "error",
        message: "Vui lòng nhập mã dự thi trước khi mở đề.",
      });
      return;
    }

    setFeedback(null);
    setVerifying(true);
    try {
      const res = await fetch("/api/exams/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error || "Mã dự thi không tồn tại hoặc đã hết hạn.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Đã tìm thấy đề thi: ${data.title}. Đang chuyển hướng...`,
      });
      router.push(`/exams/${data.examId}?code=${encodeURIComponent(trimmed)}`);
    } catch {
      setFeedback({
        type: "error",
        message: "Không thể kết nối máy chủ để xác thực mã dự thi.",
      });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Card className={`p-5 sm:p-6 ${className || ""}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#FBD1BE] bg-[#FFE5D9] text-[#9A4624] shadow-[var(--shadow-soft-xs)]">
            <Ticket className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-bold text-[#303247]">
              Vào phòng thi bằng mã dự thi
            </h2>
            <p className="text-sm text-[#55576A]">
              Dành cho đề thi bảo mật hoặc phòng kiểm tra theo lớp do giáo viên cấp mã.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center lg:w-auto lg:min-w-[380px]"
        >
          <input
            type="text"
            value={accessCode}
            onChange={(e) => {
              setAccessCode(e.target.value);
              if (feedback) setFeedback(null);
            }}
            placeholder="Nhập mã dự thi (vd: TOAN12A1)"
            aria-label="Mã dự thi"
            className="h-11 w-full min-w-0 rounded-xl border border-[#ECE8F2] bg-[#F7F7FC] px-4 text-sm font-medium text-[#303247] placeholder:text-[#6E7085] transition-[background-color,border-color,box-shadow] duration-150 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E9E2FF]"
          />
          <Button type="submit" size="lg" loading={verifying} className="shrink-0">
            <span>Mở đề thi</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium animate-modal-pop ${
            feedback.type === "error"
              ? "border-[#F8C6D8] bg-[#FFE1EC] text-[#9E2F5A]"
              : "border-[#BEEBD4] bg-[#DDF5E9] text-[#1F6E4C]"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}
    </Card>
  );
}

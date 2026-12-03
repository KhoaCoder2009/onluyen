"use client";

import React from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF9F5] p-4">
      <Card className="max-w-md p-8 text-center space-y-4">
        <h1 className="text-lg font-bold text-[#303247]">Đã xảy ra sự cố không mong muốn</h1>
        <p className="text-sm text-[#55576A]">
          {error.message || "Hệ thống đang gặp trục trặc tạm thời. Vui lòng thử lại."}
        </p>
        <Button onClick={reset}>Thử tải lại</Button>
      </Card>
    </div>
  );
}

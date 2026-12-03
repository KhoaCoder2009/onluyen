import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF9F5] p-4">
      <Card className="max-w-md p-8 text-center space-y-4">
        <p className="inline-block rounded-2xl bg-[#E9E2FF] px-4 py-1.5 text-3xl font-bold text-[#5346A8] tabular-nums">
          404
        </p>
        <h1 className="text-lg font-bold text-[#303247]">Không tìm thấy trang yêu cầu</h1>
        <p className="text-sm text-[#55576A]">
          Đường dẫn có thể đã thay đổi hoặc đề thi không còn tồn tại.
        </p>
        <Link href="/" className="inline-block">
          <Button>Quay về Trang chủ</Button>
        </Link>
      </Card>
    </div>
  );
}

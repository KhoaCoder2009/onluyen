"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";
import { Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const router = useRouter();
  const toast = useToast();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Thiếu mã xác thực đặt lại mật khẩu.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể đặt lại mật khẩu.");
        return;
      }
      toast.success("Đặt lại mật khẩu thành công");
      router.push("/login");
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6 sm:p-8">
      {error ? (
        <div className="mb-4 rounded-xl border border-[#F8C6D8] bg-[#FFE1EC] px-4 py-3 text-sm font-medium text-[#9E2F5A]">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Mật khẩu mới"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Tối thiểu 6 ký tự"
          required
        />
        <Input
          label="Xác nhận mật khẩu mới"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Nhập lại mật khẩu mới"
          required
        />
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          <CheckCircle2 className="h-4 w-4" />
          <span>Xác nhận đặt lại mật khẩu</span>
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[#55576A]">
        <Link href="/login" className="font-semibold text-[#5346A8] hover:underline">
          ← Quay lại trang đăng nhập
        </Link>
      </p>
    </Card>
  );
}

export default function ResetPasswordPage() {
  const settings = useSiteSettings();
  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#FFF9F5] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md animate-page-fade">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link href="/">
            <BrandLogo brandName={settings.brandName} logoUrl={settings.logoUrl} />
          </Link>
          <h1 className="mt-5 text-2xl font-bold tracking-[-0.02em] text-[#303247]">
            Đặt lại mật khẩu
          </h1>
          <p className="mt-1.5 text-sm text-[#55576A]">
            Thiết lập mật khẩu mới cho tài khoản của bạn
          </p>
        </div>

        <Suspense fallback={<div className="h-64 rounded-2xl border border-[#ECE8F2] bg-white p-6" />}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}

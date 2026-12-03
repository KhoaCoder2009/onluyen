"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";
import { Card } from "@/components/ui/Surface";

export default function ForgotPasswordPage() {
  const settings = useSiteSettings();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setDevResetUrl(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể xử lý yêu cầu.");
        return;
      }
      setMessage(data.message);
      if (data.devResetUrl) {
        setDevResetUrl(data.devResetUrl);
      }
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#FFF9F5] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md animate-page-fade">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link href="/">
            <BrandLogo brandName={settings.brandName} logoUrl={settings.logoUrl} />
          </Link>
          <h1 className="mt-5 text-2xl font-bold tracking-[-0.02em] text-[#303247]">
            Quên mật khẩu
          </h1>
          <p className="mt-1.5 text-sm text-[#55576A]">
            Nhập tên tài khoản hoặc email để nhận liên kết đặt lại mật khẩu mới
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          {error ? (
            <div className="mb-4 rounded-xl border border-[#F8C6D8] bg-[#FFE1EC] px-4 py-3 text-sm font-medium text-[#9E2F5A]">
              {error}
            </div>
          ) : null}

          {message ? (
            <div className="mb-4 space-y-3 rounded-xl border border-[#BEEBD4] bg-[#DDF5E9] px-4 py-3 text-sm text-[#1F6E4C]">
              <p>{message}</p>
              {devResetUrl ? (
                <div className="rounded-xl border border-[#BEEBD4] bg-white p-3 text-xs">
                  <p className="font-bold text-[#303247]">Liên kết đặt lại mật khẩu (môi trường local):</p>
                  <Link
                    href={devResetUrl}
                    className="mt-1 block break-all font-semibold text-[#5346A8] underline"
                  >
                    Mở trang đặt lại mật khẩu →
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Tài khoản / Email đã đăng ký"
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Nhập tài khoản hoặc email"
              required
            />
            <Button type="submit" className="w-full" size="lg" loading={loading}>
              <KeyRound className="h-4 w-4" />
              <span>Gửi yêu cầu đặt lại mật khẩu</span>
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-[#55576A]">
            <Link href="/login" className="font-semibold text-[#5346A8] hover:underline">
              ← Quay lại trang đăng nhập
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

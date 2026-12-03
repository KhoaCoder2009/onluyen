"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";
import { Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";

export default function LoginPage() {
  const settings = useSiteSettings();
  const router = useRouter();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại.");
        return;
      }
      toast.success("Đăng nhập thành công", `Chào mừng ${data.user.fullName}`);
      router.push(data.user.role === "ADMIN" ? "/admin" : "/");
      router.refresh();
    } catch {
      setError("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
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
            Đăng nhập tài khoản
          </h1>
          <p className="mt-1.5 text-sm text-[#55576A]">
            {settings.tagline}
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          {error ? (
            <div className="mb-5 rounded-xl border border-[#F8C6D8] bg-[#FFE1EC] px-4 py-3 text-sm font-medium text-[#9E2F5A]">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Tài khoản / Email"
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Nhập tài khoản (vd: admin, tdka)"
              required
              autoComplete="username"
            />
            <Input
              label="Mật khẩu"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />

            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E7085]">
                <Lock className="h-3.5 w-3.5" />
                Phiên làm việc bảo mật
              </span>
              <Link
                href="/forgot-password"
                className="font-semibold text-[#5346A8] hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={loading}>
              <span>Đăng nhập</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {settings.allowRegistration ? (
            <p className="mt-6 text-center text-sm text-[#55576A]">
              Chưa có tài khoản học sinh?{" "}
              <Link
                href="/register"
                className="font-bold text-[#5346A8] hover:underline"
              >
                Đăng ký ngay
              </Link>
            </p>
          ) : null}
        </Card>

        <p className="mt-6 text-center text-xs text-[#6E7085]">
          <Link href="/" className="hover:text-[#303247] inline-flex items-center gap-1.5 font-medium">
            <Mail className="h-3.5 w-3.5" />
            Quay về trang chủ hệ thống thi
          </Link>
        </p>
      </div>
    </div>
  );
}

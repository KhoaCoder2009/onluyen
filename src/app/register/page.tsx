"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";

export default function RegisterPage() {
  const settings = useSiteSettings();
  const router = useRouter();
  const toast = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [className, setClassName] = useState("");
  const [grade, setGrade] = useState("12");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, className, grade }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng ký thất bại.");
        return;
      }
      toast.success("Tạo tài khoản thành công", "Đang chuyển đến trang chủ học sinh.");
      router.push("/");
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ.");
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
            Đăng ký tài khoản học sinh
          </h1>
          <p className="mt-1.5 text-sm text-[#55576A]">
            Tạo tài khoản cá nhân để tham gia các kỳ thi trực tuyến
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          {!settings.allowRegistration ? (
            <div className="space-y-4 text-center">
              <div className="rounded-xl border border-[#F6E0A2] bg-[#FFF1C9] px-4 py-3 text-sm font-medium text-[#83580D]">
                Hệ thống hiện tạm khóa chức năng tự đăng ký. Vui lòng liên hệ quản trị viên để được cấp tài khoản.
              </div>
              <Link href="/login" className="block">
                <Button variant="primary" className="w-full">
                  Quay lại đăng nhập
                </Button>
              </Link>
            </div>
          ) : (
            <>
              {error ? (
                <div className="mb-5 rounded-xl border border-[#F8C6D8] bg-[#FFE1EC] px-4 py-3 text-sm font-medium text-[#9E2F5A]">
                  {error}
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Họ và tên"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn An"
                  required
                />
                <Input
                  label="Tài khoản / Email"
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Nhập tên tài khoản hoặc email"
                  required
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Khối lớp"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                  >
                    <option value="10">Khối 10</option>
                    <option value="11">Khối 11</option>
                    <option value="12">Khối 12</option>
                  </Select>
                  <Input
                    label="Tên lớp"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="VD: 12A1"
                  />
                </div>
                <Input
                  label="Mật khẩu"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  required
                />
                <Input
                  label="Xác nhận mật khẩu"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  required
                />

                <Button type="submit" className="w-full" size="lg" loading={loading}>
                  <UserPlus className="h-4 w-4" />
                  <span>Tạo tài khoản học sinh</span>
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-[#55576A]">
                Đã có tài khoản?{" "}
                <Link
                  href="/login"
                  className="font-bold text-[#5346A8] hover:underline"
                >
                  Đăng nhập
                </Link>
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

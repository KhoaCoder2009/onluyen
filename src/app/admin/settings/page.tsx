"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Cloud, Database, Save, Upload } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { Badge, Card, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";

const COLOR_PRESETS = [
  { name: "Pastel Lavender (Mặc định)", hex: "#8175D8" },
  { name: "Pastel Mint dịu nhẹ", hex: "#56B98C" },
  { name: "Pastel Sky hiện đại", hex: "#5D9EE5" },
  { name: "Vàng mật ong", hex: "#E7AE52" },
  { name: "San hô mềm", hex: "#E97880" },
];

export default function AdminSettingsPage() {
  const toast = useToast();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [brandName, setBrandName] = useState("EXAMHUB");
  const [tagline, setTagline] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#8175D8");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [defaultLateJoinPolicy, setDefaultLateJoinPolicy] = useState<"CLAMP_TO_END" | "FULL_DURATION_CAPPED">("CLAMP_TO_END");
  const [dbStatus, setDbStatus] = useState<{
    engine: "postgresql" | "sqlite";
    supabaseStorageConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.dbStatus) setDbStatus(d.dbStatus);
        if (d.settings) {
          setBrandName(d.settings.brandName);
          setTagline(d.settings.tagline);
          setPrimaryColor(d.settings.primaryColor);
          setLogoUrl(d.settings.logoUrl);
          setFaviconUrl(d.settings.faviconUrl);
          setAllowRegistration(Boolean(d.settings.allowRegistration));
          setDefaultLateJoinPolicy(d.settings.defaultLateJoinPolicy || "CLAMP_TO_END");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleUpload = async (file: File, target: "logo" | "favicon") => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      toast.error("Tải ảnh thất bại", data.error);
      return;
    }
    if (target === "logo") setLogoUrl(data.url);
    else setFaviconUrl(data.url);
    toast.success("Đã tải tệp ảnh lên");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName,
          tagline,
          primaryColor,
          logoUrl,
          faviconUrl,
          allowRegistration,
          defaultLateJoinPolicy,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Lưu cấu hình thất bại", data.error);
        return;
      }
      toast.success("Đã lưu cấu hình thương hiệu & hệ thống");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#303247]">Cấu hình Thương hiệu & Hệ thống</h1>
        <p className="mt-1 text-sm text-[#55576A]">
          Thay đổi tên thương hiệu, màu chủ đạo, logo, favicon và chính sách đăng ký học sinh.
        </p>
      </div>

      {dbStatus ? (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[#F7F7FC]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#ECE8F2] bg-white text-[#55576A]">
              {dbStatus.engine === "postgresql" ? (
                <Cloud className="h-4 w-4 text-[#1F6E4C]" />
              ) : (
                <Database className="h-4 w-4 text-[#55576A]" />
              )}
            </div>
            <div>
              <p className="text-sm font-bold text-[#303247]">
                Cơ sở dữ liệu & Lưu trữ
              </p>
              <p className="text-xs text-[#6E7085]">
                {dbStatus.engine === "postgresql"
                  ? "Đang chạy trên Supabase / PostgreSQL Cloud"
                  : "Đang chạy SQLite cục bộ (data/examhub.db) — cấu hình DATABASE_URL trong .env.local để chuyển sang Supabase"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={dbStatus.engine === "postgresql" ? "mint" : "neutral"}>
              {dbStatus.engine === "postgresql" ? "PostgreSQL / Supabase" : "SQLite Local"}
            </Badge>
            <Badge tone={dbStatus.supabaseStorageConfigured ? "mint" : "neutral"}>
              {dbStatus.supabaseStorageConfigured ? "Supabase Storage: Bật" : "Ảnh: Local Disk"}
            </Badge>
          </div>
        </Card>
      ) : null}

      <form onSubmit={handleSave} className="space-y-6">
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC] p-4">
            <div>
              <p className="text-xs font-semibold text-[#6E7085]">Xem trước nhận diện</p>
              <div className="mt-2">
                <BrandLogo brandName={brandName} logoUrl={logoUrl} />
              </div>
            </div>
            <div
              className="rounded-xl px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: primaryColor }}
            >
              Màu nút chính ({primaryColor})
            </div>
          </div>

          <Input
            label="Tên thương hiệu"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            required
          />

          <Input
            label="Mô tả ngắn (Tagline)"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
          />

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Màu sắc nhận diện thương hiệu
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {COLOR_PRESETS.map((p) => (
                <button
                  key={p.hex}
                  type="button"
                  onClick={() => setPrimaryColor(p.hex)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                    primaryColor.toUpperCase() === p.hex
                      ? "border-[#DDD4FB] bg-[#E9E2FF] text-[#5346A8]"
                      : "border-[#ECE8F2] bg-white text-[#55576A] hover:bg-[#F7F7FC]"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: p.hex }}
                  />
                  {p.name}
                </button>
              ))}
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                aria-label="Chọn mã màu tùy chỉnh"
                className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 p-0.5"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Logo tùy chỉnh</label>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  Tải ảnh Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(f, "logo");
                    }}
                  />
                </label>
                {logoUrl ? (
                  <Button variant="ghost" size="sm" onClick={() => setLogoUrl(null)}>
                    Dùng mặc định
                  </Button>
                ) : null}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Favicon</label>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  Tải Favicon
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(f, "favicon");
                    }}
                  />
                </label>
                {faviconUrl ? (
                  <Button variant="ghost" size="sm" onClick={() => setFaviconUrl(null)}>
                    Xóa
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-4">
            <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={allowRegistration}
                onChange={(e) => setAllowRegistration(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[var(--brand-primary)]"
              />
              Cho phép học sinh tự đăng ký tài khoản mới
            </label>

            <Select
              label="Chính sách mặc định khi vào thi muộn"
              value={defaultLateJoinPolicy}
              onChange={(e) =>
                setDefaultLateJoinPolicy(
                  e.target.value as "CLAMP_TO_END" | "FULL_DURATION_CAPPED"
                )
              }
            >
              <option value="CLAMP_TO_END">
                Cắt theo giờ đóng kỳ thi (thí sinh vào muộn chỉ làm đến thời điểm kết thúc kỳ thi)
              </option>
              <option value="FULL_DURATION_CAPPED">
                Cấp tối đa thời lượng làm bài nhưng không vượt quá hạn chót kỳ thi
              </option>
            </Select>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" />
            Lưu cấu hình
          </Button>
        </div>
      </form>
    </div>
  );
}

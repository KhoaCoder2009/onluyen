"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Save, UserCheck } from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { Avatar, Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import type { AuthUser } from "@/lib/types";

export default function ProfilePage() {
  const toast = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [className, setClassName] = useState("");
  const [grade, setGrade] = useState("12");
  const [savingInfo, setSavingInfo] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => {
        if (d.user) {
          setUser(d.user);
          setFullName(d.user.fullName || "");
          setClassName(d.user.className || "");
          setGrade(d.user.grade || "12");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingInfo(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, className, grade }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Cập nhật thất bại", data.error);
        return;
      }
      if (data.user) setUser(data.user);
      toast.success("Đã cập nhật thông tin cá nhân");
    } finally {
      setSavingInfo(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Đổi mật khẩu thất bại", data.error);
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Đã đổi mật khẩu thành công");
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <StudentShell user={user} pageTitle="Hồ sơ cá nhân">
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-[#303247]">Hồ sơ cá nhân</h1>

        {loading ? (
          <Skeleton className="h-72 w-full rounded-2xl" />
        ) : !user ? (
          <EmptyState
            icon={<UserCheck className="h-6 w-6" />}
            title="Vui lòng đăng nhập"
            action={
              <Link href="/login">
                <Button>Đăng nhập</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-6">
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE8F2] pb-5">
                <div className="flex items-center gap-3.5">
                  <Avatar name={user.fullName} src={user.avatarUrl} size="lg" />
                  <div>
                    <p className="text-base font-bold text-[#303247]">{user.fullName}</p>
                    <p className="text-xs font-medium text-[#6E7085]">
                      {user.email} · Mã định danh: {user.studentCode || "—"}
                    </p>
                  </div>
                </div>
                <Badge tone="lavender">
                  {user.role === "ADMIN" ? "Quản trị viên" : "Học sinh"}
                </Badge>
              </div>

              <form onSubmit={handleSaveInfo} className="space-y-4">
                <Input
                  label="Họ và tên"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Input
                    label="Lớp"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="VD: 12A2"
                  />
                  <Select label="Khối" value={grade} onChange={(e) => setGrade(e.target.value)}>
                    <option value="10">Khối 10</option>
                    <option value="11">Khối 11</option>
                    <option value="12">Khối 12</option>
                  </Select>
                </div>
                <Button type="submit" loading={savingInfo}>
                  <Save className="h-4 w-4" /> Lưu thông tin
                </Button>
              </form>
            </Card>

            <Card className="p-6 space-y-4">
              <h2 className="text-base font-bold text-[#303247]">Đổi mật khẩu</h2>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <Input
                  label="Mật khẩu hiện tại"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
                <Input
                  label="Mật khẩu mới (tối thiểu 6 ký tự)"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <Button type="submit" variant="outline" loading={savingPwd}>
                  Cập nhật mật khẩu
                </Button>
              </form>
            </Card>
          </div>
        )}
      </div>
    </StudentShell>
  );
}

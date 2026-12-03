"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  History,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Surface";
import type { AuthUser } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StudentHeader({
  user,
  unreadCount = 0,
}: {
  user: AuthUser | null;
  unreadCount?: number;
}) {
  const settings = useSiteSettings();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = [
    { href: "/", label: "Trang chủ", icon: Home },
    { href: "/subjects", label: "Môn thi", icon: BookOpen },
    { href: "/history", label: "Lịch sử thi", icon: History },
    { href: "/notifications", label: "Thông báo", icon: Bell, badge: unreadCount },
    { href: "/profile", label: "Hồ sơ", icon: User },
  ];

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#ECE8F2] bg-[#FFF9F5]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0">
          <BrandLogo brandName={settings.brandName} logoUrl={settings.logoUrl} />
        </Link>

        {user ? (
          <>
            <nav className="hidden lg:flex items-center gap-1" aria-label="Điều hướng chính">
              {navItems.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0",
                      active
                        ? "bg-[#E9E2FF] text-[#5346A8]"
                        : "text-[#55576A] hover:bg-white hover:text-[#303247]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                    {item.badge && item.badge > 0 ? (
                      <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--brand-primary)] px-1.5 text-[11px] font-bold text-white tabular-nums">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden lg:flex items-center gap-2.5 shrink-0">
              {user.role === "ADMIN" ? (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4FB] bg-[#F5F2FF] px-3 py-1.5 text-xs font-bold text-[#5346A8] hover:bg-[#E9E2FF] whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Quản trị
                </Link>
              ) : null}
              <Link href="/profile" className="inline-flex items-center gap-2 rounded-xl border border-[#ECE8F2] bg-white px-2.5 py-1">
                <Avatar name={user.fullName} src={user.avatarUrl} size="sm" className="h-6 w-6 text-[10px] rounded-lg" />
                <span className="text-xs font-semibold text-[#303247]">{user.fullName}</span>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                loading={loggingOut}
                className="whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </Button>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden rounded-xl border border-[#ECE8F2] bg-white p-2 text-[#55576A] hover:bg-[#F7F7FC]"
              aria-label="Mở menu điều hướng"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="outline" size="sm">
                Đăng nhập
              </Button>
            </Link>
            {settings.allowRegistration ? (
              <Link href="/register">
                <Button variant="primary" size="sm">
                  Đăng ký
                </Button>
              </Link>
            ) : null}
          </div>
        )}
      </div>

      {user && mobileOpen ? (
        <div className="border-t border-[#ECE8F2] bg-white px-4 py-3 lg:hidden">
          <div className="mb-3 rounded-xl bg-[#F7F7FC] px-3 py-2 text-xs text-[#55576A]">
            <p className="font-bold text-[#303247]">{user.fullName}</p>
            <p>{user.studentCode || user.email}</p>
          </div>
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold",
                    active
                      ? "bg-[#E9E2FF] text-[#5346A8]"
                      : "text-[#55576A] hover:bg-[#F7F7FC]"
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="rounded-full bg-[var(--brand-primary)] px-2 py-0.5 text-[11px] font-bold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
            {user.role === "ADMIN" ? (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#5346A8] hover:bg-[#F5F2FF]"
              >
                <ShieldCheck className="h-4 w-4" />
                Khu vực Quản trị
              </Link>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#9E2F5A] hover:bg-[#FFE1EC]"
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}

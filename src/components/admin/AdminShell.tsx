"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { Avatar } from "@/components/ui/Surface";
import type { AuthUser } from "@/lib/types";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/admin/subjects", label: "Môn thi", icon: BookOpen },
  { href: "/admin/questions", label: "Ngân hàng câu hỏi", icon: Database },
  { href: "/admin/exams", label: "Đề thi", icon: FileText },
  { href: "/admin/events", label: "Kỳ thi & Giám sát", icon: CalendarClock },
  { href: "/admin/students", label: "Học sinh", icon: Users },
  { href: "/admin/submissions", label: "Bài làm", icon: ClipboardCheck },
  { href: "/admin/grading", label: "Chấm tự luận", icon: CheckSquare },
  { href: "/admin/results", label: "Kết quả", icon: FileSpreadsheet },
  { href: "/admin/analytics", label: "Thống kê & Báo cáo", icon: BarChart3 },
  { href: "/admin/settings", label: "Cấu hình hệ thống", icon: Settings },
  { href: "/admin/audit-logs", label: "Nhật ký quản trị", icon: History },
];

export function AdminShell({
  user,
  children,
}: {
  user: AuthUser;
  children: React.ReactNode;
}) {
  const settings = useSiteSettings();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("examhub.admin.sidebar") === "collapsed") {
        setCollapsed(true);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "examhub.admin.sidebar",
          next ? "collapsed" : "expanded"
        );
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navContent = (isCompact: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-white">
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-[#ECE8F2]",
          isCompact ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link
          href="/admin"
          onClick={() => isMobile && setSidebarOpen(false)}
          className="flex items-center gap-2 min-w-0"
        >
          <BrandLogo
            brandName={settings.brandName}
            logoUrl={settings.logoUrl}
            compact={isCompact}
          />
          {!isCompact ? (
            <span className="rounded-lg border border-[#DDD4FB] bg-[#E9E2FF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5346A8]">
              Admin
            </span>
          ) : null}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-xl p-1.5 text-[#55576A] hover:bg-[#F7F7FC] cursor-pointer"
            aria-label="Đóng thanh bên"
          >
            <X className="h-5 w-5" />
          </button>
        ) : !isCompact ? (
          <button
            type="button"
            onClick={toggleCollapsed}
            className="hidden lg:inline-flex rounded-xl p-1.5 text-[#6E7085] hover:bg-[#F7F7FC] hover:text-[#303247] cursor-pointer"
            title="Thu gọn thanh bên"
            aria-label="Thu gọn thanh bên"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {!isMobile && isCompact ? (
        <div className="flex justify-center pt-3">
          <button
            type="button"
            onClick={toggleCollapsed}
            className="rounded-xl p-2 text-[#6E7085] hover:bg-[#F7F7FC] hover:text-[#303247] cursor-pointer"
            title="Mở rộng thanh bên"
            aria-label="Mở rộng thanh bên"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Menu quản trị"
      >
        {ADMIN_NAV.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={isCompact ? item.label : undefined}
              onClick={() => isMobile && setSidebarOpen(false)}
              className={cn(
                "flex items-center rounded-[14px] px-3 py-2.5 text-sm font-semibold transition-[background-color,color] duration-150",
                isCompact ? "justify-center px-2" : "gap-2.5",
                active
                  ? "bg-[#E9E2FF] text-[#5346A8] shadow-[var(--shadow-soft-xs)]"
                  : "text-[#55576A] hover:bg-[#F7F7FC] hover:text-[#303247]"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCompact ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-[#ECE8F2] p-3 space-y-2">
        {!isCompact ? (
          <Link
            href="/"
            className="flex items-center justify-between rounded-xl border border-[#ECE8F2] bg-[#F7F7FC] px-3 py-2 text-xs font-semibold text-[#55576A] transition-colors hover:bg-[#DDEEFF] hover:text-[#1F5B94]"
          >
            <span>Xem giao diện học sinh</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <Link
            href="/"
            title="Xem giao diện học sinh"
            className="flex h-9 items-center justify-center rounded-xl border border-[#ECE8F2] bg-[#F7F7FC] text-[#55576A] hover:bg-[#DDEEFF] hover:text-[#1F5B94]"
          >
            <ExternalLink className="h-4 w-4" />
          </Link>
        )}

        {isCompact ? (
          <div className="flex flex-col items-center gap-2 pt-1">
            <Avatar name={user.fullName} size="sm" />
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl p-2 text-[#6E7085] hover:bg-[#FFE1EC] hover:text-[#9E2F5A] cursor-pointer"
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECE8F2] bg-[#FFF9F5] p-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar name={user.fullName} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#303247]">{user.fullName}</p>
                <p className="truncate text-[11px] font-medium text-[#6E7085]">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl p-1.5 text-[#6E7085] hover:bg-[#FFE1EC] hover:text-[#9E2F5A] cursor-pointer shrink-0"
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FFF9F5] overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:flex lg:flex-col border-r border-[#ECE8F2] bg-white transition-[width] duration-200 ease-[var(--ease-out)]",
          collapsed ? "lg:w-[76px]" : "lg:w-[256px]"
        )}
      >
        {navContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#303247]/35 backdrop-blur-[2px]"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-72 bg-white h-full border-r border-[#ECE8F2] shadow-[var(--shadow-soft-lg)] animate-modal-pop"
            onClick={(e) => e.stopPropagation()}
          >
            {navContent(false, true)}
          </aside>
        </div>
      ) : null}

      <div
        className={cn(
          "flex flex-1 flex-col min-w-0 transition-[padding-left] duration-200 ease-[var(--ease-out)]",
          collapsed ? "lg:pl-[76px]" : "lg:pl-[256px]"
        )}
      >
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-[#ECE8F2] bg-[#FFF9F5]/90 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl border border-[#ECE8F2] bg-white p-2 text-[#55576A] hover:bg-[#F7F7FC] shrink-0 cursor-pointer"
              aria-label="Mở menu quản trị"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-bold text-[#303247]">
              Cổng Quản trị{" "}
              <span className="hidden sm:inline font-medium text-[#6E7085]">
                · Hệ thống Thi trực tuyến
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/admin/questions/create"
              className="hidden md:inline-flex items-center rounded-xl border border-[#ECE8F2] bg-white px-3.5 py-2 text-xs font-semibold text-[#303247] shadow-[var(--shadow-soft-xs)] hover:bg-[#F7F7FC] whitespace-nowrap"
            >
              + Tạo câu hỏi
            </Link>
            <Link
              href="/admin/exams/create"
              className="inline-flex items-center rounded-xl bg-[var(--brand-primary)] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_6px_16px_-6px_rgba(129,117,216,0.5)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
            >
              + Tạo đề thi
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0 animate-page-fade">
          {children}
        </main>
      </div>
    </div>
  );
}

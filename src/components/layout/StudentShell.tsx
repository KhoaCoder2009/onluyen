"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  History,
  Home,
  LogIn,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { SubjectIcon } from "@/components/shared/SubjectIcon";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Surface";
import { getSubjectMeta } from "@/lib/subjects-meta";
import type { AuthUser } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface SidebarSubjectItem {
  id: string;
  name: string;
  slug: string;
  icon: string;
  openExamCount?: number;
}

let cachedNavSubjects: SidebarSubjectItem[] | null = null;

export function StudentShell({
  user,
  unreadCount: unreadCountProp,
  initialSubjects,
  pageTitle,
  children,
}: {
  user: AuthUser | null;
  unreadCount?: number;
  initialSubjects?: SidebarSubjectItem[];
  pageTitle?: string;
  children: React.ReactNode;
}) {
  const settings = useSiteSettings();
  const pathname = usePathname();
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [subjects, setSubjects] = useState<SidebarSubjectItem[]>(
    () => initialSubjects || cachedNavSubjects || []
  );
  const [unreadCount, setUnreadCount] = useState<number>(unreadCountProp ?? 0);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("examhub.student.sidebar") === "collapsed") {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (initialSubjects && initialSubjects.length > 0) {
      cachedNavSubjects = initialSubjects;
      setSubjects(initialSubjects);
      return;
    }
    if (cachedNavSubjects) {
      setSubjects(cachedNavSubjects);
      return;
    }
    fetch("/api/subjects")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.subjects) {
          cachedNavSubjects = d.subjects;
          setSubjects(d.subjects);
        }
      })
      .catch(() => {});
  }, [initialSubjects]);

  useEffect(() => {
    if (unreadCountProp !== undefined) {
      setUnreadCount(unreadCountProp);
      return;
    }
    if (!user) {
      setUnreadCount(0);
      return;
    }
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.unreadCount === "number") setUnreadCount(d.unreadCount);
      })
      .catch(() => {});
  }, [unreadCountProp, user]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "examhub.student.sidebar",
          next ? "collapsed" : "expanded"
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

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

  const navItems = [
    {
      href: "/",
      label: "Trang chủ",
      icon: Home,
      exact: true,
      activeBg: "#E9E2FF",
      activeText: "#5346A8",
    },
    {
      href: "/subjects",
      label: "Môn thi",
      icon: BookOpen,
      exact: true,
      activeBg: "#DDEEFF",
      activeText: "#1F5B94",
    },
    {
      href: "/history",
      label: "Lịch sử thi",
      icon: History,
      activeBg: "#DDF5E9",
      activeText: "#1F6E4C",
    },
    {
      href: "/notifications",
      label: "Thông báo",
      icon: Bell,
      badge: unreadCount,
      activeBg: "#FFF1C9",
      activeText: "#83580D",
    },
    {
      href: "/profile",
      label: "Hồ sơ cá nhân",
      icon: User,
      activeBg: "#FFE5D9",
      activeText: "#9A4624",
    },
  ];

  const renderSidebarContent = (isCompact: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-white">
      {/* Top Logo & Collapse Control */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-[#ECE8F2]",
          isCompact ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link
          href="/"
          onClick={() => isMobile && setMobileOpen(false)}
          className="focus-visible:outline-none"
        >
          <BrandLogo
            brandName={settings.brandName}
            logoUrl={settings.logoUrl}
            compact={isCompact}
          />
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-xl p-1.5 text-[#55576A] hover:bg-[#F7F7FC] cursor-pointer"
            aria-label="Đóng menu điều hướng"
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

      {/* Scrollable Nav & Subject Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <nav className="space-y-1" aria-label="Điều hướng chính">
          {navItems.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => isMobile && setMobileOpen(false)}
                title={isCompact ? item.label : undefined}
                style={
                  active
                    ? { backgroundColor: item.activeBg, color: item.activeText }
                    : undefined
                }
                className={cn(
                  "flex items-center rounded-[14px] px-3 py-2.5 text-sm font-semibold transition-[background-color,color] duration-150 ease-[var(--ease-out)]",
                  isCompact ? "justify-center px-2" : "justify-between gap-2.5",
                  active
                    ? "shadow-[var(--shadow-soft-xs)]"
                    : "text-[#55576A] hover:bg-[#F7F7FC] hover:text-[#303247]"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCompact ? <span className="truncate">{item.label}</span> : null}
                </span>
                {!isCompact && (item.badge ?? 0) > 0 ? (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--brand-primary)] px-1.5 text-[11px] font-bold text-white tabular-nums">
                    {(item.badge ?? 0) > 99 ? "99+" : item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}

          {user?.role === "ADMIN" ? (
            <Link
              href="/admin"
              onClick={() => isMobile && setMobileOpen(false)}
              title={isCompact ? "Cổng Quản trị" : undefined}
              className={cn(
                "mt-2 flex items-center rounded-[14px] border border-[#DDD4FB] bg-[#F5F2FF] px-3 py-2.5 text-sm font-semibold text-[#5346A8] transition-colors hover:bg-[#E9E2FF]",
                isCompact ? "justify-center px-2" : "gap-2.5"
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {!isCompact ? <span className="truncate">Quản trị hệ thống</span> : null}
            </Link>
          ) : null}
        </nav>

        {/* Subject Quick-Nav */}
        {subjects.length > 0 ? (
          <div className="space-y-1.5">
            {!isCompact ? (
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-[#6E7085]">
                Môn thi trực tuyến
              </p>
            ) : (
              <div className="mx-auto my-2 h-px w-8 bg-[#ECE8F2]" />
            )}
            <nav className="space-y-1" aria-label="Danh sách môn học">
              {subjects.map((sub) => {
                const targetPath = `/subjects/${sub.slug}`;
                const active = pathname === targetPath || pathname.startsWith(`${targetPath}/`);
                const { palette } = getSubjectMeta(sub.slug, sub.name);
                return (
                  <Link
                    key={sub.id}
                    href={targetPath}
                    onClick={() => isMobile && setMobileOpen(false)}
                    title={isCompact ? sub.name : undefined}
                    style={
                      active
                        ? { backgroundColor: palette.bg, color: palette.ink }
                        : undefined
                    }
                    className={cn(
                      "flex items-center rounded-[13px] px-3 py-2 text-[13px] font-semibold transition-[background-color,color] duration-150",
                      isCompact ? "justify-center px-2" : "justify-between gap-2",
                      active
                        ? "shadow-[var(--shadow-soft-xs)]"
                        : "text-[#55576A] hover:bg-[#F7F7FC] hover:text-[#303247]"
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: active ? "#FFFFFF" : palette.softBg,
                          color: palette.ink,
                        }}
                      >
                        <SubjectIcon icon={sub.icon} className="h-3.5 w-3.5" />
                      </span>
                      {!isCompact ? <span className="truncate">{sub.name}</span> : null}
                    </span>
                    {!isCompact && (sub.openExamCount ?? 0) > 0 ? (
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums"
                        style={{
                          backgroundColor: active ? "#FFFFFF" : palette.bg,
                          color: palette.ink,
                        }}
                      >
                        {sub.openExamCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        ) : null}
      </div>

      {/* Bottom Account Card */}
      <div className="shrink-0 border-t border-[#ECE8F2] p-3">
        {user ? (
          isCompact ? (
            <div className="flex flex-col items-center gap-2">
              <Link href="/profile" title={user.fullName}>
                <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="rounded-xl p-2 text-[#6E7085] hover:bg-[#FFE1EC] hover:text-[#9E2F5A] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECE8F2] bg-[#FFF9F5] p-2.5">
              <Link
                href="/profile"
                onClick={() => isMobile && setMobileOpen(false)}
                className="flex items-center gap-2.5 min-w-0"
              >
                <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#303247]">{user.fullName}</p>
                  <p className="truncate text-[11px] font-medium text-[#6E7085]">
                    {user.role === "ADMIN" ? "Quản trị viên" : user.className ? `Lớp ${user.className}` : user.email}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="rounded-xl p-2 text-[#6E7085] transition-colors hover:bg-[#FFE1EC] hover:text-[#9E2F5A] cursor-pointer shrink-0"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )
        ) : isCompact ? (
          <Link
            href="/login"
            title="Đăng nhập"
            className="flex h-10 w-full items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white"
          >
            <LogIn className="h-4 w-4" />
          </Link>
        ) : (
          <div className="space-y-2 rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC] p-3">
            <p className="text-xs font-semibold text-[#55576A]">Đăng nhập để dự thi & lưu điểm</p>
            <div className="flex items-center gap-2">
              <Link href="/login" className="flex-1">
                <Button size="sm" className="w-full">
                  Đăng nhập
                </Button>
              </Link>
              {settings.allowRegistration ? (
                <Link href="/register">
                  <Button variant="outline" size="sm">
                    Đăng ký
                  </Button>
                </Link>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FFF9F5] overflow-x-hidden">
      {/* Desktop Fixed Soft Sidebar */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-[#ECE8F2] bg-white transition-[width] duration-200 ease-[var(--ease-out)]",
          collapsed ? "lg:w-[76px]" : "lg:w-[252px]"
        )}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#303247]/35 backdrop-blur-[2px]"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-72 border-r border-[#ECE8F2] bg-white shadow-[var(--shadow-soft-lg)] animate-modal-pop"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding-left] duration-200 ease-[var(--ease-out)]",
          collapsed ? "lg:pl-[76px]" : "lg:pl-[252px]"
        )}
      >
        {/* Top Student Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#ECE8F2] bg-[#FFF9F5]/90 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl border border-[#ECE8F2] bg-white p-2 text-[#55576A] hover:bg-[#F7F7FC] cursor-pointer shrink-0 shadow-[var(--shadow-soft-xs)]"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#303247]">
                {pageTitle ||
                  (user ? `Xin chào, ${user.fullName}!` : `${settings.brandName} — Thi trực tuyến`)}
              </p>
              <p className="hidden sm:block truncate text-xs text-[#6E7085]">
                {user
                  ? user.role === "ADMIN"
                    ? "Tài khoản Quản trị viên"
                    : `Thí sinh${user.className ? ` · Lớp ${user.className}` : ""}`
                  : settings.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/notifications"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#ECE8F2] bg-white text-[#55576A] shadow-[var(--shadow-soft-xs)] transition-colors hover:bg-[#FFF1C9] hover:text-[#83580D]"
              aria-label="Thông báo"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 ? (
                <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--brand-primary)] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </Link>

            {user ? (
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-xl border border-[#ECE8F2] bg-white px-2.5 py-1.5 shadow-[var(--shadow-soft-xs)] transition-colors hover:bg-[#F7F7FC]"
              >
                <Avatar name={user.fullName} src={user.avatarUrl} size="sm" className="h-7 w-7 text-[11px] rounded-lg" />
                <span className="hidden sm:inline max-w-[140px] truncate text-xs font-semibold text-[#303247]">
                  {user.fullName}
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login">
                  <Button variant="outline" size="sm">
                    Đăng nhập
                  </Button>
                </Link>
                {settings.allowRegistration ? (
                  <Link href="/register" className="hidden sm:inline-flex">
                    <Button size="sm">Đăng ký</Button>
                  </Link>
                ) : null}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 animate-page-fade">
          {children}
        </main>
      </div>
    </div>
  );
}

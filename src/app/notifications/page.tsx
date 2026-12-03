"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { Button } from "@/components/ui/Button";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/Surface";
import type { AuthUser } from "@/lib/types";
import { formatDateTimeVi } from "@/lib/utils";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  content: string;
  link_url: string | null;
  isRead: boolean;
  created_at: string;
}

export default function NotificationsPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, nRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/notifications"),
      ]);
      if (meRes.ok) {
        const m = await meRes.json();
        setUser(m.user ?? null);
      }
      if (nRes.ok) {
        const n = await nRes.json();
        setItems(n.notifications || []);
        setUnreadCount(n.unreadCount || 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id: string) => {
    await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    loadNotifications();
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", { method: "POST" });
    loadNotifications();
  };

  return (
    <StudentShell user={user} unreadCount={unreadCount} pageTitle="Thông báo hệ thống">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#303247]">Thông báo hệ thống</h1>
            <p className="mt-1 text-sm text-[#55576A]">
              Cập nhật lịch thi, mở đề, công bố điểm và thay đổi tài khoản.
            </p>
          </div>
          {unreadCount > 0 ? (
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="h-4 w-4" /> Đánh dấu tất cả đã đọc
            </Button>
          ) : null}
        </div>

        {loading ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : !user ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="Đăng nhập để xem thông báo"
            action={
              <Link href="/login">
                <Button>Đăng nhập</Button>
              </Link>
            }
          />
        ) : items.length === 0 ? (
          <EmptyState icon={<Bell className="h-6 w-6" />} title="Bạn chưa có thông báo nào" />
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <Card
                key={n.id}
                className={`p-5 transition-colors ${!n.isRead ? "border-[#DDD4FB] bg-[#F5F2FF]/50" : "bg-white"}`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.isRead ? <Badge tone="lavender">Mới</Badge> : null}
                      <h2 className="text-sm font-bold text-[#303247]">{n.title}</h2>
                    </div>
                    <p className="text-sm text-[#55576A]">{n.content}</p>
                    <p className="text-xs text-[#6E7085]">{formatDateTimeVi(n.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {n.link_url ? (
                      <Link href={n.link_url}>
                        <Button size="sm" variant="outline">
                          Xem chi tiết
                        </Button>
                      </Link>
                    ) : null}
                    {!n.isRead ? (
                      <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>
                        Đã đọc
                      </Button>
                    ) : null}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}

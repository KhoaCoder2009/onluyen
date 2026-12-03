import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { execute, query, toBool } from "@/lib/db";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rows = await query<{
    id: string;
    type: string;
    title: string;
    content: string;
    link_url: string | null;
    is_read: unknown;
    created_at: string;
  }>(
    `SELECT id, type, title, content, link_url, is_read, created_at
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 100`,
    [auth.user.id]
  );

  const notifications = rows.map((r) => ({
    ...r,
    isRead: toBool(r.is_read),
  }));

  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
  });
}

export async function POST() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  await execute(
    `UPDATE notifications SET is_read = $1 WHERE user_id = $2`,
    [true, auth.user.id]
  );
  return NextResponse.json({ success: true });
}

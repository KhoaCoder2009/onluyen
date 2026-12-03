import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { parseJson, query } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  const rows = await query<{
    id: string;
    actor_id: string | null;
    actor_name: string | null;
    actor_email: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    metadata: string | null;
    ip_address: string | null;
    created_at: string;
  }>(
    `SELECT l.*, p.full_name AS actor_name, p.email AS actor_email
     FROM audit_logs l
     LEFT JOIN profiles p ON p.id = l.actor_id
     ${action ? "WHERE l.action = $1" : ""}
     ORDER BY l.created_at DESC
     LIMIT 200`,
    action ? [action] : []
  );

  return NextResponse.json({
    logs: rows.map((r) => ({
      ...r,
      metadata: parseJson(r.metadata, null),
    })),
  });
}

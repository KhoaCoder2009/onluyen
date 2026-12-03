import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { execute, getDbStatus, nowIso } from "@/lib/db";
import { getSiteSettings } from "@/lib/settings";
import { sanitizeHexColor } from "@/lib/utils";
import { logAuditEvent } from "@/lib/audit";

const schema = z.object({
  brandName: z.string().trim().min(2).max(50).optional(),
  tagline: z.string().trim().max(200).optional(),
  primaryColor: z.string().optional(),
  logoUrl: z.string().nullable().optional(),
  faviconUrl: z.string().nullable().optional(),
  allowRegistration: z.boolean().optional(),
  defaultLateJoinPolicy: z.enum(["CLAMP_TO_END", "FULL_DURATION_CAPPED"]).optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const settings = await getSiteSettings();
  return NextResponse.json({ settings, dbStatus: getDbStatus() });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu cấu hình không hợp lệ." }, { status: 400 });
  }

  const d = parsed.data;
  const current = await getSiteSettings();

  await execute(
    `UPDATE site_settings
     SET brand_name = $1,
         tagline = $2,
         primary_color = $3,
         logo_url = $4,
         favicon_url = $5,
         allow_registration = $6,
         default_late_join_policy = $7,
         updated_by = $8,
         updated_at = $9
     WHERE id = 'default'`,
    [
      d.brandName ?? current.brandName,
      d.tagline ?? current.tagline,
      d.primaryColor ? sanitizeHexColor(d.primaryColor, current.primaryColor) : current.primaryColor,
      d.logoUrl === undefined ? current.logoUrl : d.logoUrl,
      d.faviconUrl === undefined ? current.faviconUrl : d.faviconUrl,
      d.allowRegistration === undefined ? current.allowRegistration : d.allowRegistration,
      d.defaultLateJoinPolicy ?? current.defaultLateJoinPolicy,
      auth.user.id,
      nowIso(),
    ]
  );

  await logAuditEvent({
    actorId: auth.user.id,
    action: "SITE_SETTINGS_UPDATED",
    entityType: "site_settings",
    entityId: "default",
    metadata: d as Record<string, unknown>,
  });

  const updated = await getSiteSettings();
  return NextResponse.json({ settings: updated });
}

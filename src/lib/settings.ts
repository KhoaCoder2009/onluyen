import { ensureDbInitialized, queryOne, toBool } from "@/lib/db";
import { getOrLoad } from "@/lib/cache";
import { sanitizeHexColor } from "@/lib/utils";
import type { LateJoinPolicy, SiteSettings } from "@/lib/types";

interface SettingsRow {
  id: string;
  brand_name: string;
  tagline: string;
  primary_color: string;
  logo_url: string | null;
  favicon_url: string | null;
  allow_registration: unknown;
  default_late_join_policy: LateJoinPolicy;
  updated_at: string;
}

const DEFAULT_SETTINGS: SiteSettings = {
  id: "default",
  brandName: "EXAMHUB",
  tagline: "Nền tảng thi trực tuyến đa môn dành cho học sinh",
  primaryColor: "#8175D8",
  logoUrl: null,
  faviconUrl: null,
  allowRegistration: true,
  defaultLateJoinPolicy: "CLAMP_TO_END",
  updatedAt: new Date().toISOString(),
};

export async function getSiteSettings(bypassCache = false): Promise<SiteSettings> {
  try {
    return await getOrLoad(
      "settings:default",
      60_000,
      async () => {
        await ensureDbInitialized();
        const row = await queryOne<SettingsRow>(
          `SELECT id, brand_name, tagline, primary_color, logo_url, favicon_url,
                  allow_registration, default_late_join_policy, updated_at
           FROM site_settings
           WHERE id = 'default'`
        );
        if (!row) return DEFAULT_SETTINGS;
        return {
          id: row.id,
          brandName: row.brand_name || "EXAMHUB",
          tagline: row.tagline || DEFAULT_SETTINGS.tagline,
          primaryColor: sanitizeHexColor(row.primary_color, "#8175D8"),
          logoUrl: row.logo_url || null,
          faviconUrl: row.favicon_url || null,
          allowRegistration: toBool(row.allow_registration),
          defaultLateJoinPolicy: row.default_late_join_policy || "CLAMP_TO_END",
          updatedAt: row.updated_at,
        };
      },
      bypassCache
    );
  } catch {
    return DEFAULT_SETTINGS;
  }
}

"use client";

import React, { createContext, useContext } from "react";
import type { SiteSettings } from "@/lib/types";

const SiteSettingsContext = createContext<SiteSettings | null>(null);

export function SiteSettingsProvider({
  settings,
  children,
}: {
  settings: SiteSettings;
  children: React.ReactNode;
}) {
  return (
    <SiteSettingsContext.Provider value={settings}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings(): SiteSettings {
  const ctx = useContext(SiteSettingsContext);
  if (!ctx) {
    return {
      id: "default",
      brandName: "EXAMHUB",
      tagline: "Nền tảng thi trực tuyến đa môn dành cho học sinh",
      primaryColor: "#8175D8",
      logoUrl: null,
      faviconUrl: null,
      allowRegistration: true,
      defaultLateJoinPolicy: "CLAMP_TO_END",
      updatedAt: "",
    };
  }
  return ctx;
}

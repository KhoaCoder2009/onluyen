import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { getSiteSettings } from "@/lib/settings";
import { darkenHex, hexToSoftTint } from "@/lib/utils";
import { SiteSettingsProvider } from "@/components/providers/SiteSettingsProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { NavigationProgress } from "@/components/ui/NavigationProgress";
import { Suspense } from "react";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `${settings.brandName} — Hệ thống thi trực tuyến đa môn`,
    description: settings.tagline,
    icons: settings.faviconUrl ? { icon: settings.faviconUrl } : undefined,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getSiteSettings();
  const isDefaultPastel = settings.primaryColor.toUpperCase() === "#8175D8";
  const brandStyle = {
    "--brand-primary": settings.primaryColor,
    "--brand-primary-hover": darkenHex(settings.primaryColor, 0.14),
    "--brand-soft": isDefaultPastel ? "#E9E2FF" : hexToSoftTint(settings.primaryColor, 0.14),
  } as React.CSSProperties;

  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${jetBrainsMono.variable}`}
      style={brandStyle}
    >
      <body className="min-h-screen bg-[#FFF9F5] text-[#303247] antialiased">
        <SiteSettingsProvider settings={settings}>
          <ToastProvider>
            <Suspense fallback={null}>
              <NavigationProgress />
            </Suspense>
            {children}
          </ToastProvider>
        </SiteSettingsProvider>
      </body>
    </html>
  );
}

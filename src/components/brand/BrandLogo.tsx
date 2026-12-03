"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  brandName = "EXAMHUB",
  logoUrl,
  compact = false,
  className,
}: {
  brandName?: string;
  logoUrl?: string | null;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={brandName}
          className="h-9 w-9 rounded-xl object-contain border border-[#ECE8F2] bg-white p-0.5 shadow-[var(--shadow-soft-xs)]"
        />
      ) : (
        <svg
          width="36"
          height="36"
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          aria-hidden="true"
        >
          {/* Soft Lavender clay base */}
          <rect width="40" height="40" rx="12" fill="var(--brand-primary)" />
          {/* Inner cream card sheet */}
          <rect
            x="9.5"
            y="8.5"
            width="21"
            height="23"
            rx="5.5"
            fill="#FFF9F5"
            fillOpacity="0.96"
          />
          {/* Minimalist lines + mint checkmark seal */}
          <rect x="13.5" y="13" width="13" height="2.6" rx="1.3" fill="#DDD4FB" />
          <rect x="13.5" y="18" width="9" height="2.4" rx="1.2" fill="#E9E2FF" />
          <circle cx="24.5" cy="25.5" r="5" fill="#56B98C" />
          <path
            d="M22.3 25.6L23.8 27.1L27 23.9"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {!compact ? (
        <span className="text-[17px] font-bold tracking-[-0.02em] text-[#303247] whitespace-nowrap">
          {brandName}
        </span>
      ) : null}
    </div>
  );
}

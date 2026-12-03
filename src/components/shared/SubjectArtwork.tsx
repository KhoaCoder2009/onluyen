import React from "react";
import { SubjectIcon } from "@/components/shared/SubjectIcon";
import { getSubjectMeta } from "@/lib/subjects-meta";
import { cn } from "@/lib/utils";

/**
 * 2.5D soft-clay rounded emblem container with subject icon and gentle depth.
 */
export function SubjectEmblem({
  slug,
  icon,
  name,
  size = "md",
  className,
}: {
  slug: string;
  icon: string;
  name?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const { palette } = getSubjectMeta(slug, name);

  const dims =
    size === "xs"
      ? "h-7 w-7 rounded-[9px]"
      : size === "sm"
        ? "h-9 w-9 rounded-xl"
        : size === "lg"
          ? "h-14 w-14 rounded-2xl"
          : "h-12 w-12 rounded-[15px]";

  const iconSize =
    size === "xs"
      ? "h-3.5 w-3.5"
      : size === "sm"
        ? "h-4 w-4"
        : size === "lg"
          ? "h-6 w-6"
          : "h-5 w-5";

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center border transition-transform duration-200 ease-[var(--ease-out)]",
        dims,
        className
      )}
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.ink,
        boxShadow: `inset 0 2px 3px rgba(255,255,255,0.75), 0 4px 10px -4px rgba(48,50,71,0.12)`,
      }}
      aria-hidden="true"
    >
      <SubjectIcon icon={icon} className={iconSize} />
    </div>
  );
}

/**
 * Clean 2.5D layered geometric corner ornament inside pastel SubjectCards.
 */
export function SubjectCornerArt({
  slug,
  icon,
  className,
}: {
  slug: string;
  icon: string;
  className?: string;
}) {
  const { palette } = getSubjectMeta(slug);

  return (
    <svg
      viewBox="0 0 120 100"
      fill="none"
      aria-hidden="true"
      className={cn(
        "pointer-events-none select-none transition-transform duration-300 ease-[var(--ease-out)]",
        className
      )}
    >
      {/* Back soft clay tile */}
      <rect
        x="26"
        y="12"
        width="82"
        height="76"
        rx="24"
        fill={palette.bg}
        fillOpacity="0.65"
        transform="rotate(6 67 50)"
      />
      {/* Front translucent ring/shape per icon */}
      {icon === "calculator" ? (
        <g stroke={palette.accent} strokeWidth="2.4" strokeLinecap="round" opacity="0.45">
          <path d="M36 74 C52 24, 72 82, 98 24" />
          <line x1="34" y1="74" x2="100" y2="74" strokeWidth="1.8" />
          <line x1="48" y1="24" x2="48" y2="82" strokeWidth="1.8" />
          <circle cx="64" cy="48" r="3.5" fill={palette.accent} />
        </g>
      ) : icon === "atom" ? (
        <g stroke={palette.accent} strokeWidth="2.2" opacity="0.45">
          <ellipse cx="68" cy="50" rx="28" ry="12" transform="rotate(-28 68 50)" />
          <ellipse cx="68" cy="50" rx="28" ry="12" transform="rotate(32 68 50)" />
          <circle cx="68" cy="50" r="5" fill={palette.accent} />
        </g>
      ) : icon === "flask" ? (
        <g stroke={palette.accent} strokeWidth="2.2" opacity="0.45">
          <polygon points="68,20 92,35 92,65 68,80 44,65 44,35" fill={palette.bg} fillOpacity="0.5" />
          <circle cx="68" cy="50" r="11" />
        </g>
      ) : icon === "landmark" ? (
        <g stroke={palette.accent} strokeWidth="2.2" strokeLinecap="round" opacity="0.45">
          <line x1="40" y1="30" x2="96" y2="30" />
          <line x1="40" y1="72" x2="96" y2="72" />
          <line x1="52" y1="30" x2="52" y2="72" />
          <line x1="68" y1="22" x2="68" y2="80" />
          <line x1="84" y1="30" x2="84" y2="72" />
          <circle cx="68" cy="51" r="4.5" fill={palette.accent} />
        </g>
      ) : icon === "dna" ? (
        <g stroke={palette.accent} strokeWidth="2.4" strokeLinecap="round" opacity="0.45">
          <path d="M40 24 C56 24, 56 76, 72 76 C88 76, 88 24, 100 24" />
          <path d="M40 76 C56 76, 56 24, 72 24 C88 24, 88 76, 100 76" />
          <line x1="50" y1="35" x2="50" y2="65" strokeWidth="1.8" />
          <line x1="86" y1="35" x2="86" y2="65" strokeWidth="1.8" />
        </g>
      ) : icon === "terminal" ? (
        <g stroke={palette.accent} strokeWidth="2.2" strokeLinecap="round" opacity="0.45">
          <rect x="38" y="24" width="60" height="50" rx="12" fill={palette.bg} fillOpacity="0.4" />
          <polyline points="52,44 60,52 52,60" />
          <line x1="66" y1="60" x2="82" y2="60" />
        </g>
      ) : (
        <g stroke={palette.accent} strokeWidth="2.2" strokeLinecap="round" opacity="0.45">
          <circle cx="62" cy="50" r="24" fill={palette.bg} fillOpacity="0.35" />
          <ellipse cx="62" cy="50" rx="11" ry="24" />
          <line x1="38" y1="50" x2="86" y2="50" />
          <path d="M92 34 A 20 20 0 0 1 92 66" />
        </g>
      )}
    </svg>
  );
}

/**
 * Compact Soft UI 2.5D layered geometric academic composition for the Student Home Welcome Banner.
 */
export function WelcomeAcademicArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 160"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none shrink-0", className)}
    >
      {/* Back soft sky shape */}
      <rect x="116" y="18" width="96" height="96" rx="28" fill="#DDEEFF" transform="rotate(8 164 66)" />
      {/* Bottom peach pill */}
      <rect x="26" y="88" width="84" height="46" rx="20" fill="#FFE5D9" transform="rotate(-6 68 111)" />
      {/* Center elevated paper card */}
      <rect
        x="64"
        y="24"
        width="112"
        height="112"
        rx="24"
        fill="#FFFFFF"
        stroke="#DDD4FB"
        strokeWidth="2"
      />
      {/* Lavender header bar inside sheet */}
      <rect x="82" y="42" width="48" height="10" rx="5" fill="#8175D8" />
      <rect x="82" y="60" width="76" height="8" rx="4" fill="#E9E2FF" />
      <rect x="82" y="76" width="60" height="8" rx="4" fill="#F1EEF9" />
      {/* Mint floating check seal */}
      <rect x="144" y="88" width="48" height="48" rx="16" fill="#DDF5E9" stroke="#BEEBD4" strokeWidth="2" />
      <path
        d="M159 112 L166 119 L179 105"
        stroke="#27895F"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Butter yellow accent circle */}
      <circle cx="52" cy="48" r="14" fill="#FFF1C9" stroke="#F6E0A2" strokeWidth="2" />
      <path d="M52 42 V54 M46 48 H58" stroke="#9A6B13" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

import React from "react";
import { cn } from "@/lib/utils";

/**
 * Pure architectural geometric hairline diagrams keyed by subject icon.
 * Strictly geometric primitives (axes, curves, polygons, wave ticks) rendered cleanly at low opacity.
 */
export function SubjectGeometry({
  icon,
  className,
}: {
  icon: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 120"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      {icon === "calculator" ? (
        <g stroke="currentColor" strokeWidth="1.25">
          <line x1="20" y1="96" x2="144" y2="96" />
          <line x1="40" y1="16" x2="40" y2="108" />
          <line x1="74" y1="92" x2="74" y2="100" />
          <line x1="108" y1="92" x2="108" y2="100" />
          <line x1="36" y1="60" x2="44" y2="60" />
          <line x1="36" y1="30" x2="44" y2="30" />
          <path d="M 24 88 C 50 18, 86 102, 138 22" />
          <circle cx="62" cy="48" r="2.5" />
          <circle cx="96" cy="70" r="2.5" />
          <line x1="46" y1="48" x2="78" y2="48" strokeDasharray="3 3" />
        </g>
      ) : icon === "atom" ? (
        <g stroke="currentColor" strokeWidth="1.25">
          <ellipse cx="86" cy="60" rx="52" ry="20" transform="rotate(-24 86 60)" />
          <ellipse cx="86" cy="60" rx="52" ry="20" transform="rotate(36 86 60)" />
          <ellipse cx="86" cy="60" rx="52" ry="20" transform="rotate(90 86 60)" />
          <circle cx="86" cy="60" r="6" />
          <circle cx="132" cy="40" r="2.5" />
          <circle cx="48" cy="84" r="2.5" />
        </g>
      ) : icon === "flask" ? (
        <g stroke="currentColor" strokeWidth="1.25">
          <polygon points="86,18 122,39 122,81 86,102 50,81 50,39" />
          <circle cx="86" cy="60" r="20" />
          <line x1="122" y1="39" x2="146" y2="26" />
          <line x1="50" y1="81" x2="26" y2="94" />
          <line x1="86" y1="18" x2="86" y2="6" />
          <circle cx="146" cy="26" r="2.5" />
          <circle cx="26" cy="94" r="2.5" />
        </g>
      ) : icon === "landmark" ? (
        <g stroke="currentColor" strokeWidth="1.25">
          <line x1="28" y1="24" x2="144" y2="24" />
          <line x1="28" y1="96" x2="144" y2="96" />
          <line x1="54" y1="24" x2="54" y2="96" />
          <line x1="86" y1="14" x2="86" y2="106" />
          <line x1="118" y1="24" x2="118" y2="96" />
          <line x1="42" y1="44" x2="86" y2="44" />
          <line x1="86" y1="68" x2="132" y2="68" />
          <circle cx="86" cy="44" r="3" />
          <circle cx="86" cy="68" r="3" />
        </g>
      ) : icon === "dna" ? (
        <g stroke="currentColor" strokeWidth="1.25">
          <path d="M 32 22 C 62 22, 62 98, 92 98 C 122 98, 122 22, 148 22" />
          <path d="M 32 98 C 62 98, 62 22, 92 22 C 122 22, 122 98, 148 98" />
          <line x1="50" y1="36" x2="50" y2="84" />
          <line x1="74" y1="42" x2="74" y2="78" />
          <line x1="110" y1="42" x2="110" y2="78" />
          <line x1="132" y1="36" x2="132" y2="84" />
        </g>
      ) : icon === "terminal" ? (
        <g stroke="currentColor" strokeWidth="1.25">
          <rect x="30" y="20" width="108" height="80" rx="8" />
          <line x1="30" y1="38" x2="138" y2="38" />
          <polyline points="54,58 44,68 54,78" />
          <line x1="68" y1="80" x2="78" y2="54" />
          <polyline points="90,58 100,68 90,78" />
          <line x1="108" y1="78" x2="126" y2="78" />
        </g>
      ) : icon === "languages" ? (
        <g stroke="currentColor" strokeWidth="1.25">
          <circle cx="72" cy="60" r="38" />
          <ellipse cx="72" cy="60" rx="18" ry="38" />
          <line x1="34" y1="60" x2="110" y2="60" />
          <line x1="40" y1="40" x2="104" y2="40" />
          <line x1="40" y1="80" x2="104" y2="80" />
          <path d="M 118 36 A 30 30 0 0 1 118 84" />
          <path d="M 130 26 A 44 44 0 0 1 130 94" />
        </g>
      ) : (
        <g stroke="currentColor" strokeWidth="1.25">
          <rect x="34" y="20" width="96" height="80" rx="6" />
          <line x1="66" y1="20" x2="66" y2="100" />
          <line x1="98" y1="20" x2="98" y2="100" />
          <line x1="34" y1="47" x2="130" y2="47" />
          <line x1="34" y1="73" x2="130" y2="73" />
        </g>
      )}
    </svg>
  );
}

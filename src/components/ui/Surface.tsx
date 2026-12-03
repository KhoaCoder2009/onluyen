"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "brand"
  | "lavender"
  | "success"
  | "mint"
  | "warning"
  | "butter"
  | "danger"
  | "pink"
  | "info"
  | "sky"
  | "peach";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  const tones: Record<BadgeTone, string> = {
    neutral: "bg-[#F3F2F8] text-[#55576A] border-[#E6E3F0]",
    brand: "bg-[#E9E2FF] text-[#5346A8] border-[#DDD4FB]",
    lavender: "bg-[#E9E2FF] text-[#5346A8] border-[#DDD4FB]",
    success: "bg-[#DDF5E9] text-[#1F6E4C] border-[#BEEBD4]",
    mint: "bg-[#DDF5E9] text-[#1F6E4C] border-[#BEEBD4]",
    warning: "bg-[#FFF1C9] text-[#83580D] border-[#F6E0A2]",
    butter: "bg-[#FFF1C9] text-[#83580D] border-[#F6E0A2]",
    danger: "bg-[#FFE1EC] text-[#9E2F5A] border-[#F8C6D8]",
    pink: "bg-[#FFE1EC] text-[#9E2F5A] border-[#F8C6D8]",
    info: "bg-[#DDEEFF] text-[#1F5B94] border-[#C5E0FA]",
    sky: "bg-[#DDEEFF] text-[#1F5B94] border-[#C5E0FA]",
    peach: "bg-[#FFE5D9] text-[#9A4624] border-[#FBD1BE]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  children: React.ReactNode;
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#ECE8F2] bg-white shadow-[var(--shadow-soft-sm)]",
        interactive && "soft-card-hover",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton-pulse rounded-xl", className)} />;
}

export function LoadingSkeleton({
  rows = 3,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-2xl" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCD5EA] bg-[#F7F7FC] px-6 py-12 text-center",
        className
      )}
    >
      {icon ? (
        <div className="mb-3.5 flex h-13 w-13 items-center justify-center rounded-2xl border border-[#DDD4FB] bg-[#E9E2FF] text-[#5346A8] shadow-[var(--shadow-soft-xs)]">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-bold text-[#303247]">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-[#55576A] leading-relaxed">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

const AVATAR_TONES = [
  { bg: "#E9E2FF", text: "#5346A8", border: "#DDD4FB" },
  { bg: "#DDEEFF", text: "#1F5B94", border: "#C5E0FA" },
  { bg: "#DDF5E9", text: "#1F6E4C", border: "#BEEBD4" },
  { bg: "#FFE5D9", text: "#9A4624", border: "#FBD1BE" },
];

export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase() || "EH";

  const idx =
    name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % AVATAR_TONES.length;
  const tone = AVATAR_TONES[idx];

  const dims =
    size === "sm"
      ? "h-8 w-8 text-xs rounded-xl"
      : size === "lg"
        ? "h-12 w-12 text-base rounded-2xl"
        : "h-10 w-10 text-sm rounded-[13px]";

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn("object-cover border border-[#ECE8F2] shrink-0", dims, className)}
      />
    );
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center border font-bold select-none",
        dims,
        className
      )}
      style={{
        backgroundColor: tone.bg,
        color: tone.text,
        borderColor: tone.border,
      }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel = "Bộ lọc",
  className,
}: {
  items: { key: T; label: string; count?: number }[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#ECE8F2] bg-[#F7F7FC] p-1",
        className
      )}
    >
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] cursor-pointer",
              active
                ? "bg-white text-[#5346A8] shadow-[var(--shadow-soft-xs)] border border-[#DDD4FB]"
                : "text-[#55576A] hover:text-[#303247] hover:bg-white/60 border border-transparent"
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                  active
                    ? "bg-[#E9E2FF] text-[#5346A8]"
                    : "bg-[#ECE8F2]/80 text-[#6E7085]"
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder = "Tìm kiếm...",
  ariaLabel = "Tìm kiếm",
  clearLabel = "Xóa từ khóa",
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  clearLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full", className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7085]" />
      <input
        type="text"
        role="searchbox"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-10 w-full rounded-xl border border-[#ECE8F2] bg-white pl-10 pr-9 text-sm text-[#303247] placeholder:text-[#6E7085] shadow-[var(--shadow-soft-xs)] transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[#E9E2FF]"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={clearLabel}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#6E7085] hover:bg-[#F7F7FC] hover:text-[#303247] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export function Dropdown<T extends string>({
  options,
  value,
  onChange,
  placeholder = "Chọn mục",
  ariaLabel = "Tùy chọn",
  align = "right",
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  placeholder?: string;
  ariaLabel?: string;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const currentLabel = options.find((o) => o.value === value)?.label || placeholder;
  const isActive = value !== "" && value !== undefined;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex h-10 items-center justify-between gap-2.5 rounded-xl border px-3.5 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] cursor-pointer whitespace-nowrap shadow-[var(--shadow-soft-xs)]",
          isActive
            ? "border-[#DDD4FB] bg-[#F5F2FF] text-[#5346A8]"
            : "border-[#ECE8F2] bg-white text-[#55576A] hover:border-[#DCD5EA] hover:bg-[#F7F7FC] hover:text-[#303247]"
        )}
      >
        <span>{currentLabel}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-[#6E7085] transition-transform duration-150 ease-[var(--ease-out)]",
            open && "rotate-180"
          )}
        />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={cn(
            "absolute top-full mt-1.5 z-30 min-w-[220px] rounded-2xl border border-[#ECE8F2] bg-white p-1.5 shadow-[var(--shadow-soft-lg)] animate-modal-pop",
            align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"
          )}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value || "empty"}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors duration-150 cursor-pointer",
                  selected
                    ? "bg-[#E9E2FF] font-semibold text-[#5346A8]"
                    : "font-medium text-[#55576A] hover:bg-[#F7F7FC] hover:text-[#303247]"
                )}
              >
                <span>{opt.label}</span>
                {selected ? <Check className="h-3.5 w-3.5 shrink-0 text-[#8175D8]" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function Table({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">{children}</table>
      </div>
    </Card>
  );
}

export function TableHead({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <thead
      className={cn(
        "border-b border-[#ECE8F2] bg-[#F7F7FC] text-xs font-bold text-[#55576A] uppercase tracking-wide",
        className
      )}
    >
      {children}
    </thead>
  );
}

export function TableRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <tr className={cn("transition-colors duration-150 hover:bg-[#F7F7FC]/80", className)}>
      {children}
    </tr>
  );
}

export function TableCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={cn("px-4 py-3.5 text-[#55576A]", className)}>{children}</td>;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  className,
}: {
  page: number;
  totalPages: number;
  onPageChange: (next: number) => void;
  className?: string;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <span className="text-xs font-medium text-[#6E7085] tabular-nums">
        Trang {page} / {totalPages}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#ECE8F2] bg-white text-[#55576A] hover:bg-[#F7F7FC] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          aria-label="Trang trước"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#ECE8F2] bg-white text-[#55576A] hover:bg-[#F7F7FC] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          aria-label="Trang sau"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading = false, disabled, children, ...props }, ref) => {
    const base =
      "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--brand-primary)] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer select-none whitespace-nowrap";

    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)] shadow-[0_6px_16px_-6px_rgba(129,117,216,0.55)]",
      secondary:
        "bg-[#E9E2FF] text-[#5346A8] border border-[#DDD4FB] hover:bg-[#DFD5FF]",
      outline:
        "border border-[#ECE8F2] bg-white text-[#303247] hover:bg-[#F7F7FC] hover:border-[#DCD5EA] shadow-[var(--shadow-soft-xs)]",
      ghost:
        "text-[#55576A] hover:bg-[#F7F7FC] hover:text-[#303247]",
      danger:
        "bg-[#E97880] text-white hover:bg-[#DC646D] shadow-[0_6px_16px_-6px_rgba(233,120,128,0.55)]",
      success:
        "bg-[#56B98C] text-white hover:bg-[#44A67A] shadow-[0_6px_16px_-6px_rgba(86,185,140,0.5)]",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-8 px-3 text-xs rounded-[10px]",
      md: "h-10 px-4 text-sm",
      lg: "h-11 px-5 text-sm",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : null}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

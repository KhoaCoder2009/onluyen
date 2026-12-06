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
      "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--brand-primary)] disabled:pointer-events-none disabled:opacity-50 active:translate-y-[1px] cursor-pointer select-none whitespace-nowrap";

    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[var(--brand-primary)] text-white border border-[#6C5FC7] border-b-[3px] border-b-[#574AB4] hover:bg-[var(--brand-primary-hover)] active:border-b",
      secondary:
        "bg-[#E9E2FF] text-[#5346A8] border border-[#DDD4FB] border-b-[3px] border-b-[#C9B9FA] hover:bg-[#DFD5FF] active:border-b",
      outline:
        "border border-[#ECE8F2] border-b-[2px] border-b-[#DCD5EA] bg-white text-[#303247] hover:bg-[#F7F7FC] hover:border-[#DCD5EA] active:border-b",
      ghost:
        "text-[#55576A] hover:bg-[#F7F7FC] hover:text-[#303247]",
      danger:
        "bg-[#E97880] text-white border border-[#D8626B] border-b-[3px] border-b-[#BE4D56] hover:bg-[#DC646D] active:border-b",
      success:
        "bg-[#56B98C] text-white border border-[#44A67A] border-b-[3px] border-b-[#348B64] hover:bg-[#44A67A] active:border-b",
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

"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function Input({
  className,
  label,
  error,
  hint,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
}) {
  const inputId = id || React.useId();
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-[#303247]">
          {label}
          {props.required ? <span className="ml-0.5 text-[#E97880]">*</span> : null}
        </label>
      ) : null}
      <input
        id={inputId}
        className={cn(
          "flex h-10 w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#303247] placeholder:text-[#6E7085] shadow-[var(--shadow-soft-xs)] transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 focus:ring-[#E9E2FF] focus:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:bg-[#F7F7FC] disabled:text-[#6E7085]",
          error ? "border-[#E97880] focus:border-[#E97880] focus:ring-[#FFE1EC]" : "border-[#ECE8F2]",
          className
        )}
        {...props}
      />
      {error ? <p className="mt-1 text-xs font-medium text-[#B93848]">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-[#6E7085]">{hint}</p> : null}
    </div>
  );
}

export function Textarea({
  className,
  label,
  error,
  hint,
  id,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
  hint?: string;
}) {
  const inputId = id || React.useId();
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-[#303247]">
          {label}
          {props.required ? <span className="ml-0.5 text-[#E97880]">*</span> : null}
        </label>
      ) : null}
      <textarea
        id={inputId}
        className={cn(
          "flex min-h-[88px] w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#303247] placeholder:text-[#6E7085] shadow-[var(--shadow-soft-xs)] transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 focus:ring-[#E9E2FF] focus:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:bg-[#F7F7FC]",
          error ? "border-[#E97880]" : "border-[#ECE8F2]",
          className
        )}
        {...props}
      />
      {error ? <p className="mt-1 text-xs font-medium text-[#B93848]">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-[#6E7085]">{hint}</p> : null}
    </div>
  );
}

export function Select({
  className,
  label,
  error,
  children,
  id,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  error?: string;
}) {
  const inputId = id || React.useId();
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-[#303247]">
          {label}
          {props.required ? <span className="ml-0.5 text-[#E97880]">*</span> : null}
        </label>
      ) : null}
      <select
        id={inputId}
        className={cn(
          "flex h-10 w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#303247] shadow-[var(--shadow-soft-xs)] transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 focus:ring-[#E9E2FF] focus:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:bg-[#F7F7FC]",
          error ? "border-[#E97880]" : "border-[#ECE8F2]",
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error ? <p className="mt-1 text-xs font-medium text-[#B93848]">{error}</p> : null}
    </div>
  );
}

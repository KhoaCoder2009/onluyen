"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, "id">) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => removeToast(id), 4500);
    },
    [removeToast]
  );

  const api: ToastContextValue = {
    showToast,
    success: (title, description) => showToast({ type: "success", title, description }),
    error: (title, description) => showToast({ type: "error", title, description }),
    info: (title, description) => showToast({ type: "info", title, description }),
    warning: (title, description) => showToast({ type: "warning", title, description }),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((t) => {
          const styles =
            t.type === "success"
              ? "border-[#BEEBD4] bg-white text-[#303247]"
              : t.type === "error"
                ? "border-[#F8C6D8] bg-white text-[#303247]"
                : t.type === "warning"
                  ? "border-[#F6E0A2] bg-white text-[#303247]"
                  : "border-[#DDD4FB] bg-white text-[#303247]";

          const iconWrap =
            t.type === "success"
              ? "bg-[#DDF5E9] text-[#1F6E4C]"
              : t.type === "error"
                ? "bg-[#FFE1EC] text-[#9E2F5A]"
                : t.type === "warning"
                  ? "bg-[#FFF1C9] text-[#83580D]"
                  : "bg-[#E9E2FF] text-[#5346A8]";

          const icon =
            t.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : t.type === "error" || t.type === "warning" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <Info className="h-4 w-4 shrink-0" />
            );

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-[var(--shadow-soft-md)] animate-modal-pop ${styles}`}
            >
              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${iconWrap}`}>
                {icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-5 text-[#303247]">{t.title}</p>
                {t.description ? (
                  <p className="mt-0.5 text-xs text-[#55576A] leading-4">{t.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="rounded-lg p-1 text-[#6E7085] hover:bg-[#F7F7FC] hover:text-[#303247] cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}

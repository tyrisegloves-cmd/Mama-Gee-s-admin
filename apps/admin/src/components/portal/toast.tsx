"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type ToastInput = { title: string; description?: string; tone?: "success" | "error" };
type ToastItem = { id: number; title: string; description?: string; tone: "success" | "error" };

const ToastContext = createContext<{ push: (toast: ToastInput) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (toast: ToastInput) => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((current) => [...current.slice(-2), { id, title: toast.title, description: toast.description, tone: toast.tone ?? "success" }]);
      window.setTimeout(() => dismiss(id), 5000);
    },
    [dismiss],
  );

  const api = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6">
        {toasts.map((toast) => {
          const Icon = toast.tone === "success" ? CheckCircle2 : AlertCircle;
          return (
            <div
              key={toast.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-[#EFE4D3] bg-white p-4 shadow-xl animate-rise-in"
            >
              <Icon className={`mt-0.5 size-5 shrink-0 ${toast.tone === "success" ? "text-emerald-600" : "text-[#a83d4a]"}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#5D260B]">{toast.title}</p>
                {toast.description && <p className="mt-0.5 text-xs leading-5 text-[#795F4D]">{toast.description}</p>}
              </div>
              <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification" className="rounded p-0.5 text-[#8C7A61] hover:text-[#5D260B]">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}

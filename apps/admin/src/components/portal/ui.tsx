import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { RESERVATION_STATUS_LABELS, type ReservationStatus } from "@/lib/portal-types";

const statusStyles: Record<ReservationStatus, string> = {
  pending: "bg-[#FFF4E2] text-[#B35C00] border-[#FFD9A8]",
  confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
  completed: "bg-[#F5F0E8] text-[#78634E] border-[#E8DFD2]",
};

export function StatusBadge({ status }: { status: string }) {
  const known = status as ReservationStatus;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
        statusStyles[known] ?? "bg-[#F5F0E8] text-[#78634E] border-[#E8DFD2]"
      }`}
    >
      {RESERVATION_STATUS_LABELS[known] ?? status}
    </span>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "danger" }) {
  const toneClass = {
    neutral: "bg-[#F5F0E8] text-[#78634E]",
    success: "bg-emerald-50 text-emerald-700",
    warning: "bg-[#FFF4E2] text-[#B35C00]",
    danger: "bg-red-50 text-red-700",
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${toneClass}`}>{children}</span>;
}

/** Intro line under the page title (the title itself lives in the top bar). */
export function PageIntro({ description, actions }: { description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1">{description && <p className="max-w-3xl text-sm leading-6 text-[#795F4D]">{description}</p>}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#E8DFD2] bg-white p-10 text-center">
      <p className="font-serif text-xl text-[#5D260B]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-[#795F4D]">{message}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div role="alert" className="rounded-2xl border border-[#a83d4a]/25 bg-[#a83d4a]/5 p-6 text-center">
      <p className="font-serif text-xl text-[#a83d4a]">Something went wrong</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-[#795F4D]">{message}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-[#EFE4D3] bg-white shadow-[0_4px_20px_rgba(93,38,11,0.05)] ${className}`}>{children}</div>;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
};

const buttonVariants = {
  primary: "bg-[#F57C00] text-white shadow-sm hover:bg-[#E65100]",
  secondary: "border border-[#E8DFD2] bg-white text-[#5D260B] hover:border-[#F57C00]",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
  ghost: "text-[#795F4D] hover:bg-[#FFF4E2] hover:text-[#5D260B]",
};

const buttonSizes = {
  sm: "px-3 py-1.5 text-xs uppercase tracking-wider",
  md: "px-4 py-2.5 text-sm",
};

export function Button({ variant = "primary", size = "md", className = "", type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F57C00] disabled:cursor-not-allowed disabled:opacity-60 ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
    />
  );
}

export const inputClass =
  "w-full rounded-lg border border-[#E8DFD2] bg-white px-3 py-2 text-sm text-[#5D260B] outline-none transition-colors placeholder:text-[#B08D5F]/70 focus:border-[#F57C00] focus:bg-[#FFFDFA]";

export const labelClass = "text-xs font-bold uppercase tracking-wider text-[#795F4D]";

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && <p className="text-xs leading-5 text-[#8C7A61]">{hint}</p>}
    </div>
  );
}

export function FilterLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${
        active ? "border-[#F57C00] bg-[#F57C00] text-white" : "border-[#E8DFD2] bg-white text-[#795F4D] hover:border-[#F57C00] hover:text-[#E65100]"
      }`}
    >
      {children}
    </Link>
  );
}

export function buildPageHref(base: string, query: Record<string, string | undefined>, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `${base}?${text}` : base;
}

export function Pager({ page, pageSize, total, base, query }: { page: number; pageSize: number; total: number; base: string; query: Record<string, string | undefined> }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-[#795F4D]">
        Showing {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={buildPageHref(base, query, page - 1)} className={pagerLinkClass}>
            Previous
          </Link>
        ) : (
          <span aria-disabled="true" className={`${pagerLinkClass} cursor-not-allowed opacity-50`}>
            Previous
          </span>
        )}
        {to < total ? (
          <Link href={buildPageHref(base, query, page + 1)} className={pagerLinkClass}>
            Next
          </Link>
        ) : (
          <span aria-disabled="true" className={`${pagerLinkClass} cursor-not-allowed opacity-50`}>
            Next
          </span>
        )}
      </div>
    </nav>
  );
}

export const pagerLinkClass =
  "inline-flex items-center rounded-lg border border-[#E8DFD2] bg-white px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#5D260B] transition-colors hover:border-[#F57C00] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F57C00]";

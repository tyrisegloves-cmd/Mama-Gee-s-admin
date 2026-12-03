"use client";

import { Loader2, Lock, LogIn, Mail, Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import { portalLogin } from "./actions";
import { PUBLIC_SITE_URL } from "@/lib/portal-nav";

type PortalTab = "admin" | "staff";

const tabMeta: Record<PortalTab, { label: string; hint: string }> = {
  admin: { label: "Admin", hint: "Full management access" },
  staff: { label: "Staff", hint: "Daily operations access" },
};

/**
 * Portal sign-in form. The Admin/Staff tabs express the intended portal ONLY
 * — actual privileges are decided server-side from the database profile role
 * (see admin/login/actions.ts). The tab is never treated as a role.
 */
export function PortalLoginForm({ next }: { next: string | null }) {
  const [tab, setTab] = useState<PortalTab>("admin");
  const [showPassword, setShowPassword] = useState(false);
  const [submittedTab, setSubmittedTab] = useState<PortalTab>("admin");
  const [state, formAction, isPending] = useActionState(portalLogin, { error: "" });

  const submit = (formData: FormData) => {
    setSubmittedTab(tab);
    formAction(formData);
  };

  return (
    <main className="grid min-h-screen bg-[#FFFEFA] lg:grid-cols-[minmax(0,420px)_1fr]">
      {/* Brand panel (desktop) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#5D260B] p-10 text-[#FFFEFA] lg:flex">
        <div className="flex items-center gap-3">
          <Image src="/images/logo-circle.png" alt="Mama Gee and Sons Eatery" width={52} height={52} className="rounded-full ring-2 ring-[#FFB300]" />
          <div>
            <p className="font-serif text-xl leading-tight">Mama Gee &amp; Sons</p>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-[.28em] text-[#FFB300]">Eatery · Osu, Accra</p>
          </div>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.3em] text-[#FFB300]">Restricted area</p>
          <h1 className="mt-3 font-serif text-4xl leading-tight">Staff &amp; Administrator Portal</h1>
          <p className="mt-4 max-w-xs text-sm leading-6 text-[#FFFEFA]/70">
            For authorised team members only. Access is verified against your assigned role.
          </p>
        </div>
        <p className="text-[10px] uppercase tracking-[.2em] text-[#FFFEFA]/40">© 2026 Mama Gee and Sons Eatery</p>
      </aside>

      {/* Form panel */}
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          {/* Compact brand header (mobile) */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src="/images/logo-circle.png" alt="Mama Gee and Sons Eatery" width={44} height={44} className="rounded-full ring-2 ring-[#FFB300]" />
            <div>
              <p className="font-serif text-lg leading-tight text-[#5D260B]">Mama Gee &amp; Sons</p>
              <p className="text-[8.5px] font-bold uppercase tracking-[.24em] text-[#F57C00]">Portal sign-in</p>
            </div>
          </div>

          <h2 className="font-serif text-3xl text-[#5D260B]">Portal sign-in</h2>
          <p className="mt-2 text-sm text-[#795F4D]">Choose your portal and sign in with your team account.</p>

          {/* Admin / Staff tabs */}
          <div role="group" aria-label="Portal type" className="mt-8 grid grid-cols-2 gap-1 rounded-xl border border-[#F0DFC3] bg-white p-1.5">
            {(Object.keys(tabMeta) as PortalTab[]).map((key) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-pressed={active}
                  className={`rounded-lg px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F57C00] ${
                    active ? "bg-[#F57C00] text-white shadow-sm" : "text-[#5D260B] hover:bg-[#FFF4E2]"
                  }`}
                >
                  {tabMeta[key].label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-center text-xs text-[#8C7A61]">{tabMeta[tab].hint}</p>

          <form action={submit} className="mt-6 grid gap-4">
            <input type="hidden" name="portal" value={tab} />
            <input type="hidden" name="next" value={next ?? ""} />

            <label htmlFor="portal-email" className="grid gap-1.5">
              <span className="text-xs font-bold uppercase tracking-[.14em] text-[#795F4D]">Email address</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#B08D5F]" aria-hidden="true" />
                <input
                  id="portal-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@mamageeandsons.com"
                  className="w-full rounded-xl border border-[#F0DFC3] bg-white py-3 pl-10 pr-3 text-sm text-[#5D260B] outline-none transition-colors placeholder:text-[#B08D5F]/70 focus:border-[#F57C00]"
                />
              </div>
            </label>

            <label htmlFor="portal-password" className="grid gap-1.5">
              <span className="text-xs font-bold uppercase tracking-[.14em] text-[#795F4D]">Password</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#B08D5F]" aria-hidden="true" />
                <input
                  id="portal-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Your password"
                  className="w-full rounded-xl border border-[#F0DFC3] bg-white py-3 pl-10 pr-11 text-sm text-[#5D260B] outline-none transition-colors placeholder:text-[#B08D5F]/70 focus:border-[#F57C00]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C7A61] transition-colors hover:text-[#F57C00] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F57C00]"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                </button>
              </div>
            </label>

            {submittedTab === tab && state.error && (
              <p role="alert" className="rounded-lg border border-[#a83d4a]/20 bg-[#a83d4a]/8 px-3 py-2.5 text-sm font-medium text-[#a83d4a]">
                {state.error}
              </p>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F57C00] px-4 py-3.5 text-sm font-bold text-white shadow-md transition-colors hover:bg-[#E65100] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F57C00] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Signing in…
                </>
              ) : (
                <>
                  Sign in to {tabMeta[tab].label} <LogIn className="size-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <Link
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-block text-xs font-bold uppercase tracking-[.18em] text-[#8C7A61] transition-colors hover:text-[#F57C00]"
          >
            ← Back to website
          </Link>
        </div>
      </section>
    </main>
  );
}

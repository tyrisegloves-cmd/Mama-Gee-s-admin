"use client";

import {
  Bell,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  UserCog,
  Users,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { portalLogout } from "@/app/admin/login/actions";
import { initials } from "@/lib/format";
import type { PortalRole } from "@/lib/admin-auth";
import { PUBLIC_SITE_URL, navFor, navForPath, type NavItem } from "@/lib/portal-nav";

const icons: Record<string, LucideIcon> = {
  "/admin": LayoutDashboard,
  "/admin/reservations": CalendarDays,
  "/admin/messages": Mail,
  "/admin/menu": UtensilsCrossed,
  "/admin/customers": Users,
  "/admin/staff": UserCog,
  "/admin/audit": ScrollText,
};

const roleLabels: Record<PortalRole, string> = { admin: "Administrator", staff: "Staff" };

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB300]";

type Props = { role: PortalRole; name: string; email: string; unreadCount: number | null; children: ReactNode };

/**
 * Portal chrome: collapsible sidebar, top bar with page title, unread-message
 * indicator and account menu. Navigation is filtered by the VERIFIED database role.
 */
export function PortalShell({ role, name, email, unreadCount, children }: Props) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const items = navFor(role);
  const current = navForPath(pathname, role);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [accountOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const navigation = (
    <nav aria-label="Portal" className="grid gap-6">
      {(["Operations", "Administration"] as const).map((group) => {
        const groupItems = items.filter((item: NavItem) => item.group === group);
        if (!groupItems.length) return null;
        return (
          <div key={group}>
            {!collapsed && (
              <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[.24em] text-[#FFFEFA]/45">{group}</p>
            )}
            <ul className="grid gap-1">
              {groupItems.map((item) => {
                const Icon = icons[item.href];
                const active = current?.href === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`flex items-center gap-3 rounded-xl text-sm font-semibold transition-colors ${focusRing} ${
                        collapsed ? "justify-center px-0 py-2.5" : "px-3 py-2.5"
                      } ${active ? "bg-[#F57C00] text-white shadow-sm" : "text-[#FFFEFA]/80 hover:bg-white/10 hover:text-white"}`}
                    >
                      {Icon && <Icon className="size-[18px] shrink-0" aria-hidden="true" />}
                      <span className={collapsed ? "sr-only" : ""}>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-[#F57C00] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-[#3D1805]/55 animate-fade-in lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col overflow-y-auto bg-gradient-to-b from-[#5D260B] to-[#4A1E08] px-3 py-5 transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 lg:transition-[width] ${
          collapsed ? "lg:w-[76px]" : "lg:w-[272px]"
        } ${mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between px-2">
          <Link href="/admin" onClick={() => setMobileOpen(false)} aria-label="Mama Gee and Sons portal home" className={`flex items-center gap-3 rounded-xl py-1.5 ${focusRing}`}>
            <Image src="/images/logo-circle.png" alt="" width={40} height={40} className="shrink-0 rounded-full ring-2 ring-[#FFB300]" />
            {!collapsed && (
              <span className="leading-tight">
                <span className="block font-serif text-lg text-[#FFFEFA]">Mama Gee &amp; Sons</span>
                <span className="block text-[8.5px] font-bold uppercase tracking-[.24em] text-[#FFB300]">Team Portal</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className={`grid size-9 place-items-center rounded-lg text-[#FFFEFA]/80 hover:bg-white/10 lg:hidden ${focusRing}`}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 flex-1">{navigation}</div>

        <div className={`mt-6 grid gap-1 border-t border-[#FFFEFA]/15 pt-4 ${collapsed ? "justify-items-center" : ""}`}>
          <Link
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            title={collapsed ? "View website" : undefined}
            className={`flex items-center gap-3 rounded-xl text-xs font-bold uppercase tracking-widest text-[#FFFEFA]/60 transition-colors hover:bg-white/10 hover:text-white ${focusRing} ${
              collapsed ? "p-2.5" : "px-3 py-2.5"
            }`}
          >
            <UtensilsCrossed className="size-3.5 shrink-0" aria-hidden="true" />
            <span className={collapsed ? "sr-only" : ""}>View website</span>
          </Link>
          <form action={portalLogout}>
            <button
              type="submit"
              title={collapsed ? "Sign out" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl text-left text-xs font-bold uppercase tracking-widest text-[#FFFEFA]/60 transition-colors hover:bg-white/10 hover:text-white ${focusRing} ${
                collapsed ? "justify-center p-2.5" : "px-3 py-2.5"
              }`}
            >
              <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
              <span className={collapsed ? "sr-only" : ""}>Sign out</span>
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-[#EFE4D3] bg-[#FFFEFA]/90 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className={`grid size-10 shrink-0 place-items-center rounded-lg border border-[#E8DFD2] bg-white text-[#5D260B] lg:hidden ${focusRing}`}
            >
              <MenuIcon className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              className={`hidden size-10 shrink-0 place-items-center rounded-lg border border-[#E8DFD2] bg-white text-[#5D260B] hover:border-[#F57C00] lg:grid ${focusRing}`}
            >
              {collapsed ? <PanelLeftOpen className="size-4" aria-hidden="true" /> : <PanelLeftClose className="size-4" aria-hidden="true" />}
            </button>

            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-bold uppercase tracking-[.24em] text-[#B35C00]">{current?.group ?? "Portal"}</p>
              <h1 className="truncate font-serif text-xl leading-tight text-[#5D260B]">{current?.title ?? "Portal"}</h1>
            </div>

            <Link
              href="/admin/messages"
              aria-label={unreadCount && unreadCount > 0 ? `${unreadCount} unread messages` : "Messages, no unread messages"}
              className={`relative grid size-10 shrink-0 place-items-center rounded-lg border border-[#E8DFD2] bg-white text-[#5D260B] transition-colors hover:border-[#F57C00] ${focusRing}`}
            >
              <Bell className="size-4" aria-hidden="true" />
              {unreadCount !== null && unreadCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-[#F57C00] px-1 text-[10px] font-bold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>

            <div ref={accountRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setAccountOpen((value) => !value)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className={`flex items-center gap-2 rounded-full border border-[#E8DFD2] bg-white p-1 transition-colors hover:border-[#F57C00] ${focusRing}`}
              >
                <span className="grid size-8 place-items-center rounded-full bg-[#5D260B] text-xs font-bold text-[#FFB300]">{initials(name, email)}</span>
                <span className="hidden text-left leading-tight md:block">
                  <span className="block max-w-36 truncate text-xs font-bold text-[#5D260B]">{name || "Team member"}</span>
                  <span className="block text-[11px] text-[#795F4D]">{roleLabels[role]}</span>
                </span>
                <ChevronDown className="mr-1 hidden size-4 text-[#8C7A61] md:block" aria-hidden="true" />
              </button>
              <span className="ml-2 hidden rounded-full bg-[#F57C00]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E65100] sm:inline">
                {role === "admin" ? "Admin" : "Staff"}
              </span>

              {accountOpen && (
                <div role="menu" aria-label="Account" className="absolute right-0 top-full z-40 mt-2 w-64 rounded-xl border border-[#EFE4D3] bg-white p-2 shadow-xl animate-rise-in">
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-bold text-[#5D260B]">{name || "Team member"}</p>
                    <p className="truncate text-xs text-[#795F4D]">{email}</p>
                    <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-[#B35C00]">Access level: {roleLabels[role]}</p>
                  </div>
                  <Link
                    href={PUBLIC_SITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setAccountOpen(false)}
                    className={`mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#5D260B] hover:bg-[#FFF4E2] ${focusRing}`}
                  >
                    <ExternalLink className="size-4" aria-hidden="true" /> View website
                  </Link>
                  <form action={portalLogout}>
                    <button
                      type="submit"
                      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#a83d4a] hover:bg-red-50 ${focusRing}`}
                    >
                      <LogOut className="size-4" aria-hidden="true" /> Sign out
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="content" className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

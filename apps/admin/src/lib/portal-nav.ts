import type { PortalRole } from "@/lib/admin-auth";

export type NavItem = { href: string; label: string; title: string; group: "Operations" | "Administration"; roles: PortalRole[] };

/** Address of the customer website, used for the portal's "view website" links. */
export const PUBLIC_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.mamageeandsons.com";

export const navItems: NavItem[] = [
  { href: "/admin", label: "Overview", title: "Overview", group: "Operations", roles: ["staff", "admin"] },
  { href: "/admin/reservations", label: "Reservations", title: "Reservations", group: "Operations", roles: ["staff", "admin"] },
  { href: "/admin/messages", label: "Messages", title: "Messages", group: "Operations", roles: ["staff", "admin"] },
  { href: "/admin/menu", label: "Menu", title: "Menu management", group: "Operations", roles: ["staff", "admin"] },
  { href: "/admin/customers", label: "Customers", title: "Customers", group: "Administration", roles: ["admin"] },
  { href: "/admin/staff", label: "Staff", title: "Staff management", group: "Administration", roles: ["admin"] },
  { href: "/admin/audit", label: "Audit logs", title: "Audit logs", group: "Administration", roles: ["admin"] },
];

/**
 * Role-aware navigation — the VERIFIED database role decides what appears;
 * the login tab never does. Client-safe: contains no server-only imports.
 */
export function navFor(role: PortalRole): NavItem[] {
  return navItems.filter((item) => item.roles.includes(role));
}

export function navForPath(pathname: string, role: PortalRole): NavItem | undefined {
  return navFor(role).find((item) => item.href === pathname || pathname.startsWith(`${item.href}/`));
}

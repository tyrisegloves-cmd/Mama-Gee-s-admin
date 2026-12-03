import { redirect } from "next/navigation";
import { getPortalSession, type PortalSession } from "@/lib/admin-auth";

export type AuthedPortalSession = Extract<PortalSession, { status: "authenticated" }>;

/**
 * SERVER-ONLY guard for portal pages. A portal session is always required;
 * passing "admin" additionally restricts the page to administrators. Staff
 * hitting an admin-only page are redirected to the overview (a safe return
 * that never loops). Navigation config lives in portal-nav.ts (client-safe).
 */
export async function requirePortal(role?: "admin"): Promise<AuthedPortalSession> {
  const session = await getPortalSession();
  if (session.status !== "authenticated") redirect("/admin/login");
  if (role === "admin" && session.role !== "admin") redirect("/admin");
  return session;
}

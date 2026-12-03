import { safeNextPath } from "@mama-gee/shared/redirect";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

/** Roles permitted to enter the staff/administrator portal. */
export type PortalRole = "admin" | "staff";

/** Form state returned by the portal login server action. */
export type PortalLoginState = { error: string };

/**
 * Result of a portal authorization check. Distinguishes "no session" from
 * "session exists but the role is not permitted" internally; visitors only
 * ever see a redirect or a generic error, never which one fired.
 */
export type PortalSession =
  | { status: "authenticated"; userId: string; email: string; name: string; role: PortalRole }
  | { status: "unauthenticated" }
  | { status: "forbidden" };

/**
 * Validates a post-login destination. Reuses the site-wide open-redirect
 * guard, then additionally constrains the result to portal-internal paths —
 * nobody (customer, staff, or admin) is ever redirected out of /admin by a
 * login flow.
 */
export function safePortalPath(raw: string | null | undefined): string {
  const path = safeNextPath(raw, "/admin");
  return path === "/admin" || path.startsWith("/admin/") ? path : "/admin";
}

/**
 * Server-side portal authorization. The Supabase session and the caller's own
 * public.profiles row are the ONLY sources of truth: tab selection, query
 * parameters, and user-editable metadata are never consulted.
 *
 * Fails closed: any error, missing profile, or unexpected role yields
 * "forbidden" rather than access.
 */
export async function getPortalSession(): Promise<PortalSession> {
  if (!isSupabaseConfigured()) return { status: "unauthenticated" };
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) return { status: "unauthenticated" };

    // RLS on public.profiles guarantees only the caller's own row is visible.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) return { status: "forbidden" };
    if (profile.role === "admin" || profile.role === "staff") {
      return {
        status: "authenticated",
        userId: user.id,
        email: user.email ?? "",
        name: profile.full_name ?? "",
        role: profile.role,
      };
    }
    return { status: "forbidden" };
  } catch {
    // Unexpected failure: fail closed, treat as unauthenticated.
    return { status: "unauthenticated" };
  }
}

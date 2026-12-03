"use server";

import { redirect } from "next/navigation";
import { safePortalPath, type PortalLoginState } from "@/lib/admin-auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * Portal sign-in. The submitted tab expresses the user's INTENDED portal
 * only — authorization is decided entirely by the database profile role of
 * the authenticated identity. On any tab/role mismatch the session is signed
 * out again (fail closed: no half-authorized session is left behind) and a
 * clear, non-enumerating message is returned.
 */
export async function portalLogin(
  _prevState: PortalLoginState,
  formData: FormData,
): Promise<PortalLoginState> {
  const portal = String(formData.get("portal") ?? "admin") === "staff" ? "staff" : "admin";
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const rawNext = formData.get("next");
  const next = safePortalPath(typeof rawNext === "string" ? rawNext : null);

  if (!email || !password) {
    return { error: "Please enter your email address and password." };
  }
  if (!isSupabaseConfigured()) {
    return { error: "Portal sign-in is temporarily unavailable. Please try again later." };
  }

  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });

  // Generic message: never reveal whether the address exists or which
  // role an arbitrary account holds.
  if (authError || !data?.user) {
    return { error: "Invalid email address or password." };
  }

  // Authoritative role from the database (RLS: only the caller's own row).
  // A missing/unreadable profile fails closed as an unauthorized account.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  const role = profile?.role ?? null;

  if (portal === "admin") {
    if (role === "admin") redirect(next); // success — throws NEXT_REDIRECT
    await supabase.auth.signOut();
    return {
      error:
        role === "staff"
          ? "This account has Staff access. Please use the Staff tab."
          : "This account is not authorized for the admin portal.",
    };
  }

  if (role === "staff") redirect(next); // success — throws NEXT_REDIRECT
  await supabase.auth.signOut();
  return {
    error:
      role === "admin"
        ? "This account has Administrator access. Please select the Admin tab."
        : "This account is not authorized for the staff portal.",
  };
}

/**
 * Portal sign-out. Global scope revokes the refresh token on every device —
 * deliberately stronger than the customer sign-out's local scope, because
 * these are privileged sessions. Customer authentication is unaffected.
 */
export async function portalLogout(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}

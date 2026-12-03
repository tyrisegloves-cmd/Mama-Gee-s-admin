import { createClient } from "@/lib/supabase/client";

export type PortalFunction =
  | "portal_set_reservation_status"
  | "portal_set_message_read"
  | "portal_set_menu_availability"
  | "portal_set_role";

export type PortalResult = { ok: true } | { ok: false; message: string };

/**
 * Calls one of the portal's database operations. The database decides whether
 * the signed-in user may perform it; this only reports the outcome.
 */
export async function runPortalFunction(name: PortalFunction, args: Record<string, unknown>): Promise<PortalResult> {
  const { data, error } = await createClient().rpc(name, args);
  if (error) return { ok: false, message: describeError(error.code) };
  return data === true
    ? { ok: true }
    : { ok: false, message: "That change wasn't allowed. The record may no longer exist, or your account isn't permitted to make it." };
}

function describeError(code: string | undefined): string {
  if (code === "42501") return "You don't have permission to make that change.";
  if (code === "PGRST202") return "This action isn't available yet. Please try again later.";
  return "The change wasn't saved. Please try again.";
}

import type { StaffRow } from "@/lib/portal-types";

export type AccountStatus = { label: string; tone: "success" | "danger" | "neutral" };

/** Sign-in state of a staff account, judged against the current time. */
export function accountStatus(row: Pick<StaffRow, "last_sign_in_at" | "banned_until">, now = Date.now()): AccountStatus {
  if (row.banned_until && new Date(row.banned_until).getTime() > now) return { label: "Suspended", tone: "danger" };
  if (!row.last_sign_in_at) return { label: "Never signed in", tone: "neutral" };
  return { label: "Active", tone: "success" };
}

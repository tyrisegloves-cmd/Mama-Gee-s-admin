"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { runPortalFunction } from "@/lib/portal-api";
import { accountStatus } from "@/lib/account-status";
import { cleanSearchTerm, formatDateOnly, formatTimestamp, initials } from "@/lib/format";
import type { CustomerRow, StaffRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/portal/overlay";
import { useToast } from "@/components/portal/toast";
import { Badge, Button, EmptyState, Field, PageIntro, inputClass } from "@/components/portal/ui";

type Props = { rows: StaffRow[]; currentUserId: string };
type Role = "admin" | "staff" | "customer";

const ROLE_LABELS: Record<Role, string> = { admin: "Administrator", staff: "Staff", customer: "Customer" };
const ROLE_OPTIONS: Role[] = ["staff", "admin", "customer"];

export function StaffList({ rows, currentUserId }: Props) {
  const router = useRouter();
  const { push } = useToast();
  const [roleTarget, setRoleTarget] = useState<StaffRow | null>(null);
  const [nextRole, setNextRole] = useState<Role>("staff");
  const [savingRole, setSavingRole] = useState(false);
  const [grantOpen, setGrantOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<CustomerRow[] | null>(null);
  const [grantError, setGrantError] = useState("");
  const [searching, setSearching] = useState(false);
  const [grantingId, setGrantingId] = useState<string | null>(null);
  // Applied instantly after a successful change, until the refreshed rows arrive.
  const [roleEdit, setRoleEdit] = useState<{ id: string; from: string; to: Role } | null>(null);

  function roleOf(row: StaffRow) {
    return roleEdit && roleEdit.id === row.id && (row.role === roleEdit.from || row.role === roleEdit.to) ? roleEdit.to : row.role;
  }

  function openRoleDialog(row: StaffRow) {
    setNextRole(row.role);
    setRoleTarget(row);
  }

  async function saveRole() {
    const row = roleTarget;
    if (!row || savingRole) return;
    setSavingRole(true);
    const result = await runPortalFunction("portal_set_role", { p_user_id: row.id, p_role: nextRole });
    setSavingRole(false);
    if (!result.ok) {
      push({
        title: "Role not changed",
        description: nextRole !== "admin" && row.role === "admin" ? "At least one administrator must remain." : result.message,
        tone: "error",
      });
      return;
    }
    if (nextRole === "customer") {
      setRoleEdit(null);
    } else {
      setRoleEdit({ id: row.id, from: row.role, to: nextRole });
    }
    setRoleTarget(null);
    push({
      title: "Access updated",
      description: nextRole === "customer" ? `${nameOf(row)} no longer has portal access.` : `${nameOf(row)} is now ${nextRole === "admin" ? "an administrator" : "a staff member"}.`,
    });
    router.refresh();
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = cleanSearchTerm(term);
    if (cleaned.length < 2) {
      setGrantError("Enter at least two letters of the name or email address.");
      return;
    }
    setSearching(true);
    setGrantError("");
    const { data, error } = await createClient().rpc("portal_list_customers", { p_search: cleaned, p_limit: 10 });
    setSearching(false);
    if (error) {
      setResults(null);
      setGrantError("The search didn't complete. Please try again.");
      return;
    }
    setResults((data ?? []) as unknown as CustomerRow[]);
  }

  async function grantAccess(row: CustomerRow, role: Exclude<Role, "customer">) {
    if (grantingId) return;
    setGrantingId(row.id);
    const result = await runPortalFunction("portal_set_role", { p_user_id: row.id, p_role: role });
    setGrantingId(null);
    if (!result.ok) {
      setGrantError(result.message);
      return;
    }
    setGrantOpen(false);
    setTerm("");
    setResults(null);
    push({ title: "Access granted", description: `${nameOf(row)} is now ${role === "admin" ? "an administrator" : "a staff member"}.` });
    router.refresh();
  }

  const roleDialogWarning =
    nextRole === "customer"
      ? "They will immediately lose access to this portal. Their customer account on the website is kept."
      : nextRole === "admin"
        ? "Administrators can change the menu, delete reservations and manage staff and customer accounts."
        : "Staff can manage reservations, messages and dish availability. They cannot change the menu, customers or staff.";

  return (
    <>
      <PageIntro
        description="Team members with access to this portal. Accounts are created in the Supabase Dashboard; portal access is granted here."
        actions={
          <Button onClick={() => setGrantOpen(true)}>Add staff member</Button>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No portal accounts listed" message="Use “Add staff member” to give an existing account access to this portal." />
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-[#EFE4D3] bg-white shadow-[0_4px_20px_rgba(93,38,11,0.05)]">
          {rows.map((row) => {
            const role = roleOf(row);
            const status = accountStatus(row);
            const isSelf = row.id === currentUserId;
            return (
              <li key={row.id} className="flex flex-wrap items-center gap-4 border-b border-[#F2E8DA] px-5 py-4 last:border-b-0">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#FAF0E4] text-sm font-bold text-[#8C5A00]">
                  {initials(row.full_name ?? "", row.email ?? "")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-bold text-[#4A2410]">
                    {nameOf(row)}
                    <Badge tone={role === "admin" ? "warning" : "neutral"}>{ROLE_LABELS[role]}</Badge>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    {isSelf && <span className="text-xs font-semibold text-[#88715D]">Your account</span>}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#795F4D]">
                    {row.email || "No email"}
                    {row.phone ? ` · ${row.phone}` : ""}
                    {` · Added ${formatDateOnly(row.created_at)}`}
                    {row.last_sign_in_at ? ` · Last sign-in ${formatTimestamp(row.last_sign_in_at)}` : ""}
                  </p>
                </div>
                {!isSelf && (
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => openRoleDialog(row)}>
                      Change access
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-4 text-xs leading-5 text-[#88715D]">
        Suspending or deleting an account is done in the Supabase Dashboard. You can&apos;t change the access level of your own account.
      </p>

      <Modal
        open={roleTarget !== null}
        onClose={() => (savingRole ? undefined : setRoleTarget(null))}
        title="Change access level"
        description={roleTarget ? nameOf(roleTarget) : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoleTarget(null)} disabled={savingRole}>
              Cancel
            </Button>
            <Button onClick={saveRole} disabled={savingRole || roleTarget !== null && roleOf(roleTarget) === nextRole}>
              {savingRole ? "Saving…" : "Update access"}
            </Button>
          </>
        }
      >
        {roleTarget && (
          <div className="grid gap-4">
            <Field label="Access level" htmlFor="staff-role">
              <select id="staff-role" value={nextRole} onChange={(event) => setNextRole(event.target.value as Role)} className={inputClass}>
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                    {role === "customer" ? " — no portal access" : ""}
                  </option>
                ))}
              </select>
            </Field>
            <p className="rounded-xl bg-[#FFF9EF] px-4 py-3 text-sm leading-6 text-[#795F4D]">{roleDialogWarning}</p>
          </div>
        )}
      </Modal>

      <Modal
        open={grantOpen}
        onClose={() => (grantingId ? undefined : setGrantOpen(false))}
        title="Add staff member"
        description="Ask the project owner to create the person's account in the Supabase Dashboard first, then find it below."
        footer={
          <Button variant="secondary" onClick={() => setGrantOpen(false)} disabled={grantingId !== null}>
            Close
          </Button>
        }
      >
        <div className="grid gap-4">
          <form onSubmit={search} role="search" className="flex gap-2">
            <input
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Name or email address"
              aria-label="Search for the account"
              className={inputClass}
            />
            <Button type="submit" disabled={searching}>
              {searching ? "Searching…" : "Search"}
            </Button>
          </form>
          {grantError && (
            <p role="alert" className="rounded-lg border border-[#a83d4a]/25 bg-[#a83d4a]/5 px-3 py-2 text-sm font-semibold text-[#a83d4a]">
              {grantError}
            </p>
          )}
          {results && results.length === 0 && <p className="text-sm text-[#795F4D]">No customer account matches that search.</p>}
          {results && results.length > 0 && (
            <ul className="divide-y divide-[#F2E8DA] rounded-xl border border-[#EFE4D3]">
              {results.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#4A2410]">{row.full_name?.trim() || "Unnamed account"}</p>
                    <p className="truncate text-xs text-[#795F4D]">{row.email || "No email"}</p>
                  </div>
                  <Button size="sm" onClick={() => grantAccess(row, "staff")} disabled={grantingId !== null}>
                    Make staff
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => grantAccess(row, "admin")} disabled={grantingId !== null}>
                    Make administrator
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

    </>
  );
}

function nameOf(row: { full_name: string | null }) {
  return row.full_name?.trim() || "Unnamed account";
}

import { ErrorState, PageIntro } from "@/components/portal/ui";
import { requirePortal } from "@/lib/portal";
import type { StaffRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/server";
import { StaffList } from "./staff-list";

export const dynamic = "force-dynamic";

/**
 * Staff and administrator accounts (administrators only). Accounts are
 * created by the project owner in the Supabase Dashboard; giving an account
 * portal access happens here through portal_set_role, which checks the
 * caller's role in the database, refuses self-changes and records the change.
 * Suspending or deleting an account stays in the Supabase Dashboard.
 */
export default async function StaffPage() {
  const session = await requirePortal("admin");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("portal_list_staff");

  return (
    <div className="animate-fade-in">
      {error ? (
        <>
          <PageIntro description="Team members with access to this portal." />
          <ErrorState
            message={error.code === "PGRST202" ? "Staff accounts need the portal database update to be applied first." : "Staff accounts couldn't be loaded."}
          />
        </>
      ) : (
        <StaffList rows={(data ?? []) as unknown as StaffRow[]} currentUserId={session.userId} />
      )}
    </div>
  );
}

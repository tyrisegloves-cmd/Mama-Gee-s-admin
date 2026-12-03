import { Search } from "lucide-react";
import Link from "next/link";
import { describeAudit } from "@/components/portal/audit-text";
import { RetryButton } from "@/components/portal/retry-button";
import { Button, EmptyState, ErrorState, FilterLink, PageIntro, inputClass } from "@/components/portal/ui";
import { cleanSearchTerm, formatTimestamp, initials, readTextParam } from "@/lib/format";
import { requirePortal } from "@/lib/portal";
import type { AuditRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/server";

const BASE = "/admin/audit";
const ENTITIES = [
  { value: "reservation", label: "Reservations" },
  { value: "contact_message", label: "Messages" },
  { value: "menu_item", label: "Menu" },
  { value: "profile", label: "Accounts" },
];

export const dynamic = "force-dynamic";

/**
 * Activity log (administrators only). Records are produced by the database
 * when a staff or administrator session changes reservations, messages, menu
 * items or account roles. The page is read-only.
 */
export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePortal("admin");
  const params = await searchParams;

  const rawEntity = readTextParam(params.entity);
  const entity = ENTITIES.some((item) => item.value === rawEntity) ? rawEntity : "";
  const q = cleanSearchTerm(readTextParam(params.q)).toLowerCase();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("portal_list_audit", { p_limit: 200 });

  function chipHref(nextEntity: string) {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (nextEntity) search.set("entity", nextEntity);
    const text = search.toString();
    return text ? `${BASE}?${text}` : BASE;
  }

  return (
    <div className="animate-fade-in">
      <PageIntro description="Changes made from this portal to reservations, messages, menu items and account access, with who made them and when. The 200 most recent entries are shown." />

      {error ? (
        <ErrorState
          message={error.code === "PGRST202" ? "The activity log needs the portal database update to be applied first." : "The activity log couldn't be loaded."}
          action={<RetryButton />}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <FilterLink href={chipHref("")} active={!entity}>
              All activity
            </FilterLink>
            {ENTITIES.map((item) => (
              <FilterLink key={item.value} href={chipHref(item.value)} active={entity === item.value}>
                {item.label}
              </FilterLink>
            ))}
          </div>

          <form method="get" role="search" className="mb-6 flex flex-wrap items-center gap-3">
            <input type="hidden" name="entity" value={entity} />
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#B08D5F]" aria-hidden="true" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search by team member or change"
                aria-label="Search activity"
                className={`${inputClass} pl-9`}
              />
            </div>
            <Button type="submit">Apply</Button>
            {(q || entity) && (
              <Link href={BASE} className="inline-flex items-center rounded-lg px-3 py-2 text-sm font-bold text-[#795F4D] hover:bg-[#FFF4E2] hover:text-[#5D260B]">
                Reset
              </Link>
            )}
          </form>

          <AuditTimeline
            rows={((data ?? []) as unknown as AuditRow[]).filter((row) => {
              if (entity && row.entity_type !== entity) return false;
              if (!q) return true;
              const text = describeAudit(row);
              return [row.actor_name ?? "", row.actor_email ?? "", text.title, text.detail ?? ""].some((value) => value.toLowerCase().includes(q));
            })}
            filtered={Boolean(q || entity)}
          />
        </>
      )}
    </div>
  );
}

function AuditTimeline({ rows, filtered }: { rows: AuditRow[]; filtered: boolean }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title={filtered ? "No activity matches" : "No activity recorded yet"}
        message={filtered ? "Try a different search or category." : "Changes made from this portal will be listed here automatically."}
      />
    );
  }

  return (
    <ol className="overflow-hidden rounded-2xl border border-[#EFE4D3] bg-white shadow-[0_4px_20px_rgba(93,38,11,0.05)]">
      {rows.map((row) => {
        const text = describeAudit(row);
        return (
          <li key={row.id} className="flex gap-4 border-b border-[#F2E8DA] px-5 py-4 last:border-b-0">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#FAF0E4] text-[11px] font-bold text-[#8C5A00]">
              {initials(row.actor_name ?? "", row.actor_email ?? "")}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-[#4A2410]">
                <span className="font-bold">{row.actor_name?.trim() || row.actor_email || "Team member"}</span>
                <span className="text-[#795F4D]"> — {text.title}</span>
              </p>
              {(text.detail || row.actor_email) && (
                <p className="mt-0.5 truncate text-xs text-[#88715D]">
                  {text.detail}
                  {text.detail && row.actor_email ? " · " : ""}
                  {row.actor_email}
                </p>
              )}
            </div>
            <time dateTime={row.created_at} className="shrink-0 text-xs text-[#88715D]">
              {formatTimestamp(row.created_at)}
            </time>
          </li>
        );
      })}
    </ol>
  );
}

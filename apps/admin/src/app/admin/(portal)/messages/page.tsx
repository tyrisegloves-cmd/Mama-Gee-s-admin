import { Search } from "lucide-react";
import Link from "next/link";
import { RetryButton } from "@/components/portal/retry-button";
import { Button, ErrorState, FilterLink, PageIntro, inputClass } from "@/components/portal/ui";
import { cleanSearchTerm, readPageParam, readTextParam } from "@/lib/format";
import { requirePortal } from "@/lib/portal";
import type { MessageRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/server";
import { MessagesList } from "./messages-list";

const PAGE_SIZE = 25;
const BASE = "/admin/messages";
type ReadFilter = "" | "unread" | "read";

export const dynamic = "force-dynamic";

/**
 * Contact messages from the public website. Both roles can read messages and
 * mark them read or unread; nothing here deletes messages.
 */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePortal();
  const params = await searchParams;

  const rawFilter = readTextParam(params.filter);
  const filter: ReadFilter = rawFilter === "unread" || rawFilter === "read" ? rawFilter : "";
  const q = cleanSearchTerm(readTextParam(params.q));
  const page = readPageParam(params.page);

  const supabase = await createClient();

  function filtered(countOnly = false) {
    let query = supabase.from("contact_messages").select(countOnly ? "id" : "*", countOnly ? { count: "exact", head: true } : undefined);
    if (q) query = query.or(`name.ilike.*${q}*,email.ilike.*${q}*,subject.ilike.*${q}*,message.ilike.*${q}*`);
    if (filter === "unread") query = query.eq("is_read", false);
    if (filter === "read") query = query.eq("is_read", true);
    return query;
  }

  const [rows, countResult, unreadResult] = await Promise.all([
    filtered().order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    filtered(true),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
  ]);

  const total = countResult.error ? 0 : countResult.count ?? 0;
  const unread = unreadResult.error ? null : unreadResult.count ?? 0;

  function tabHref(nextFilter: ReadFilter) {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (nextFilter) search.set("filter", nextFilter);
    const text = search.toString();
    return text ? `${BASE}?${text}` : BASE;
  }

  return (
    <div className="animate-fade-in">
      <PageIntro description="Messages sent through the website's contact form. Mark a message as read once it has been handled." />

      <div className="mb-4 flex flex-wrap gap-2">
        <FilterLink href={tabHref("")} active={!filter}>
          All
        </FilterLink>
        <FilterLink href={tabHref("unread")} active={filter === "unread"}>
          Unread{unread !== null ? ` (${unread})` : ""}
        </FilterLink>
        <FilterLink href={tabHref("read")} active={filter === "read"}>
          Read
        </FilterLink>
      </div>

      <form method="get" role="search" className="mb-6 flex flex-wrap items-center gap-3">
        <input type="hidden" name="filter" value={filter} />
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#B08D5F]" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search sender, email, subject or message"
            aria-label="Search messages"
            className={`${inputClass} pl-9`}
          />
        </div>
        <Button type="submit">Apply</Button>
        {(q || filter) && (
          <Link href={BASE} className="inline-flex items-center rounded-lg px-3 py-2 text-sm font-bold text-[#795F4D] hover:bg-[#FFF4E2] hover:text-[#5D260B]">
            Reset
          </Link>
        )}
      </form>

      {rows.error ? (
        <ErrorState message="Messages couldn't be loaded." action={<RetryButton />} />
      ) : (
        <MessagesList
          rows={(rows.data ?? []) as unknown as MessageRow[]}
          total={total}
          page={page}
          pageSize={PAGE_SIZE}
          hasFilters={Boolean(q || filter)}
          filter={filter}
          query={{ q, filter }}
        />
      )}
    </div>
  );
}

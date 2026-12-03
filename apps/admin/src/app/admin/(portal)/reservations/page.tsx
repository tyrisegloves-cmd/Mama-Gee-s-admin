import { Search } from "lucide-react";
import Link from "next/link";
import { todayInAccra } from "@mama-gee/shared/validation";
import { RetryButton } from "@/components/portal/retry-button";
import { Button, ErrorState, FilterLink, PageIntro, inputClass } from "@/components/portal/ui";
import { cleanSearchTerm, readPageParam, readTextParam } from "@/lib/format";
import { requirePortal } from "@/lib/portal";
import { isReservationStatus, RESERVATION_STATUSES, RESERVATION_STATUS_LABELS, type ReservationRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/server";
import { ReservationsTable } from "./reservations-table";

const PAGE_SIZE = 25;
const BASE = "/admin/reservations";

export const dynamic = "force-dynamic";

/**
 * Reservation management. Both roles read everything; status changes run
 * through the portal_set_reservation_status database operation, which is the
 * only write path for staff. Only administrators see the delete action.
 */
export default async function ReservationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePortal();
  const params = await searchParams;

  const rawStatus = readTextParam(params.status);
  const status = isReservationStatus(rawStatus) ? rawStatus : "";
  const rawDate = readTextParam(params.date);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : "";
  const q = cleanSearchTerm(readTextParam(params.q));
  const page = readPageParam(params.page);
  const today = todayInAccra();

  const supabase = await createClient();

  function filtered(countOnly = false) {
    let query = supabase.from("reservations").select(countOnly ? "id" : "*", countOnly ? { count: "exact", head: true } : undefined);
    if (q) query = query.or(`first_name.ilike.*${q}*,last_name.ilike.*${q}*,email.ilike.*${q}*,phone.ilike.*${q}*`);
    if (status) query = query.eq("status", status);
    if (date) query = query.eq("reservation_date", date);
    return query;
  }

  const [rows, countResult, pendingResult] = await Promise.all([
    filtered()
      .order("reservation_date", { ascending: false })
      .order("reservation_time", { ascending: true })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    filtered(true),
    supabase.from("reservations").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  const total = countResult.error ? 0 : countResult.count ?? 0;
  const pending = pendingResult.error ? null : pendingResult.count ?? 0;
  const hasFilters = Boolean(q || status || date);

  function chipHref(nextStatus: string, nextDate = date) {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (nextDate) search.set("date", nextDate);
    if (nextStatus) search.set("status", nextStatus);
    const text = search.toString();
    return text ? `${BASE}?${text}` : BASE;
  }

  return (
    <div className="animate-fade-in">
      <PageIntro description="Guest table requests. Confirm or cancel pending requests — the guest is then informed by the restaurant." />

      {pending !== null && pending > 0 && status !== "pending" && (
        <Link
          href={chipHref("pending")}
          className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FFD9A8] bg-[#FFF4E2] px-4 py-3 text-sm font-semibold text-[#8C4A00] transition-colors hover:border-[#F57C00]"
        >
          <span>
            <span className="font-serif text-2xl leading-none">{pending}</span> pending {pending === 1 ? "reservation" : "reservations"} awaiting a response
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-[#E65100]">Review pending</span>
        </Link>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <FilterLink href={chipHref("")} active={!status}>
          All
        </FilterLink>
        {RESERVATION_STATUSES.map((value) => (
          <FilterLink key={value} href={chipHref(value)} active={status === value}>
            {RESERVATION_STATUS_LABELS[value]}
          </FilterLink>
        ))}
        <FilterLink href={chipHref("", today)} active={date === today}>
          Today
        </FilterLink>
      </div>

      <form method="get" role="search" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_170px_170px_auto] lg:items-end">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#B08D5F]" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search name, email or phone"
            aria-label="Search reservations"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select name="status" defaultValue={status} aria-label="Filter by status" className={inputClass}>
          <option value="">Any status</option>
          {RESERVATION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {RESERVATION_STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <div className="relative">
          <input type="date" name="date" defaultValue={date} aria-label="Filter by date" className={inputClass} />
          {date && (
            <Link href={chipHref(status, "")} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-[#E65100] hover:underline">
              Clear
            </Link>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="submit">Apply</Button>
          {hasFilters && (
            <Link href={BASE} className="inline-flex items-center rounded-lg px-3 text-sm font-bold text-[#795F4D] hover:bg-[#FFF4E2] hover:text-[#5D260B]">
              Reset
            </Link>
          )}
        </div>
      </form>

      {rows.error ? (
        <ErrorState message="Reservations couldn't be loaded." action={<RetryButton />} />
      ) : (
        <ReservationsTable
          rows={(rows.data ?? []) as unknown as ReservationRow[]}
          role={session.role}
          total={total}
          page={page}
          pageSize={PAGE_SIZE}
          hasFilters={hasFilters}
          query={{ q, status, date }}
        />
      )}
    </div>
  );
}

import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Mail, ScrollText, UtensilsCrossed, XCircle } from "lucide-react";
import Link from "next/link";
import { todayInAccra } from "@mama-gee/shared/validation";
import { describeAudit } from "@/components/portal/audit-text";
import { RetryButton } from "@/components/portal/retry-button";
import { Card, EmptyState, ErrorState, StatusBadge } from "@/components/portal/ui";
import { getPortalSession } from "@/lib/admin-auth";
import { formatDateOnly, formatTimestamp } from "@/lib/format";
import type { AuditRow, ReservationRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Count = number | null;

type StatProps = { label: string; value: Count; href: string; icon: typeof Clock3; hint: string };

function Stat({ label, value, href, icon: Icon, hint }: StatProps) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-[#EFE4D3] bg-white p-5 shadow-[0_4px_20px_rgba(93,38,11,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F57C00]/60 hover:shadow-[0_8px_24px_rgba(93,38,11,0.1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F57C00]"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-[#795F4D]">{label}</p>
        <Icon className="size-5 text-[#F57C00]" aria-hidden="true" />
      </div>
      <p className="mt-3 font-serif text-4xl leading-none text-[#5D260B]">{value === null ? "—" : value.toLocaleString("en-GB")}</p>
      <p className="mt-2 flex items-center gap-1 text-xs text-[#8C7A61]">
        {value === null ? "Couldn't load" : hint}
        <ArrowRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
      </p>
    </Link>
  );
}

/**
 * Overview. Every figure is a live database count filtered by the session's
 * row-level security visibility; no sample data anywhere.
 */
export default async function OverviewPage() {
  const session = await getPortalSession();
  if (session.status !== "authenticated") return null;
  const supabase = await createClient();
  const today = todayInAccra();

  async function countOf(table: string, filters: Record<string, string | boolean> = {}): Promise<Count> {
    let query = supabase.from(table).select("*", { count: "exact", head: true });
    for (const [column, value] of Object.entries(filters)) query = query.eq(column, value);
    const { count, error } = await query;
    return error ? null : count ?? 0;
  }

  const [totalReservations, pending, confirmed, cancelled, todays, unread, menuTotal, menuAvailable, recentReservations, recentMessages, activity] =
    await Promise.all([
      countOf("reservations"),
      countOf("reservations", { status: "pending" }),
      countOf("reservations", { status: "confirmed" }),
      countOf("reservations", { status: "cancelled" }),
      countOf("reservations", { reservation_date: today }),
      countOf("contact_messages", { is_read: false }),
      countOf("menu_items"),
      countOf("menu_items", { is_available: true }),
      supabase
        .from("reservations")
        .select("id, first_name, last_name, reservation_date, reservation_time, guests, status")
        .order("created_at", { ascending: false })
        .limit(6),
      supabase
        .from("contact_messages")
        .select("id, name, subject, message, is_read, created_at")
        .order("created_at", { ascending: false })
        .limit(5),
      session.role === "admin" ? supabase.rpc("portal_list_audit", { p_limit: 8 }) : Promise.resolve({ data: null, error: null }),
    ]);

  const menuUnavailable = menuTotal === null || menuAvailable === null ? null : menuTotal - menuAvailable;
  const stats: StatProps[] = [
    { label: "Total reservations", value: totalReservations, href: "/admin/reservations", icon: CalendarDays, hint: "All time" },
    { label: "Pending", value: pending, href: "/admin/reservations?status=pending", icon: Clock3, hint: "Awaiting a response" },
    { label: "Confirmed", value: confirmed, href: "/admin/reservations?status=confirmed", icon: CheckCircle2, hint: "Ready to welcome" },
    { label: "Cancelled", value: cancelled, href: "/admin/reservations?status=cancelled", icon: XCircle, hint: "All time" },
    { label: "Today's reservations", value: todays, href: `/admin/reservations?date=${today}`, icon: CalendarDays, hint: formatDateOnly(today) },
    { label: "Unread messages", value: unread, href: "/admin/messages?filter=unread", icon: Mail, hint: "From the contact form" },
    { label: "Menu items", value: menuTotal, href: "/admin/menu", icon: UtensilsCrossed, hint: "Dishes and drinks" },
    { label: "Available", value: menuAvailable, href: "/admin/menu", icon: UtensilsCrossed, hint: "Shown on the public menu" },
    { label: "Unavailable", value: menuUnavailable, href: "/admin/menu", icon: UtensilsCrossed, hint: "Hidden from the public menu" },
  ];
  const allFailed = stats.every((stat) => stat.value === null);
  const availableShare = menuTotal !== null && menuTotal > 0 && menuAvailable !== null ? Math.round((menuAvailable / menuTotal) * 100) : 0;

  return (
    <div className="animate-fade-in">
      <p className="mb-6 max-w-3xl text-sm leading-6 text-[#795F4D]">
        Live operational snapshot for {formatDateOnly(today)}. Figures update whenever the page is refreshed.
      </p>

      {allFailed ? (
        <ErrorState message="Dashboard figures couldn't be loaded." action={<RetryButton />} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {stats.map((stat) => (
            <Stat key={stat.label} {...stat} />
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <div className="flex items-center justify-between gap-3 border-b border-[#F2E8DA] px-5 py-4">
            <h2 className="font-serif text-xl text-[#5D260B]">Recent reservations</h2>
            <Link href="/admin/reservations" className="text-xs font-bold uppercase tracking-wider text-[#E65100] hover:underline">
              View all
            </Link>
          </div>
          {recentReservations.error ? (
            <div className="p-5">
              <ErrorState message="Recent reservations couldn't be loaded." />
            </div>
          ) : !recentReservations.data?.length ? (
            <div className="p-5">
              <EmptyState title="No reservations yet" message="New requests appear here as guests book a table." />
            </div>
          ) : (
            <ul className="divide-y divide-[#F2E8DA]">
              {(recentReservations.data as unknown as Pick<ReservationRow, "id" | "first_name" | "last_name" | "reservation_date" | "reservation_time" | "guests" | "status">[]).map(
                (reservation) => (
                  <li key={reservation.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#5D260B]">
                        {reservation.first_name} {reservation.last_name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#795F4D]">
                        {formatDateOnly(reservation.reservation_date)} · {reservation.reservation_time} · {reservation.guests}{" "}
                        {reservation.guests === 1 ? "guest" : "guests"}
                      </p>
                    </div>
                    <StatusBadge status={reservation.status} />
                  </li>
                ),
              )}
            </ul>
          )}
        </Card>

        <div className="grid content-start gap-6">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-xl text-[#5D260B]">Menu availability</h2>
              <Link href="/admin/menu" className="text-xs font-bold uppercase tracking-wider text-[#E65100] hover:underline">
                Manage
              </Link>
            </div>
            {menuUnavailable === null || menuTotal === 0 ? (
              <p className="mt-3 text-sm text-[#795F4D]">{menuTotal === 0 ? "No menu items yet." : "Availability couldn't be loaded."}</p>
            ) : (
              <>
                <div className="mt-4 h-3 overflow-hidden rounded-full bg-[#F5F0E8]" role="img" aria-label={`${availableShare}% of menu items available`}>
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${availableShare}%` }} />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[#795F4D]">Total</dt>
                    <dd className="mt-1 font-serif text-2xl text-[#5D260B]">{menuTotal}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[#795F4D]">Available</dt>
                    <dd className="mt-1 font-serif text-2xl text-emerald-700">{menuAvailable}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[#795F4D]">Unavailable</dt>
                    <dd className="mt-1 font-serif text-2xl text-red-700">{menuUnavailable}</dd>
                  </div>
                </dl>
              </>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-3 border-b border-[#F2E8DA] px-5 py-4">
              <h2 className="font-serif text-xl text-[#5D260B]">Recent messages</h2>
              <Link href="/admin/messages" className="text-xs font-bold uppercase tracking-wider text-[#E65100] hover:underline">
                View all
              </Link>
            </div>
            {recentMessages.error ? (
              <div className="p-5">
                <ErrorState message="Recent messages couldn't be loaded." />
              </div>
            ) : !recentMessages.data?.length ? (
              <div className="p-5">
                <EmptyState title="No messages yet" message="Contact-form enquiries appear here as customers write in." />
              </div>
            ) : (
              <ul className="divide-y divide-[#F2E8DA]">
                {(recentMessages.data as unknown as { id: string; name: string; subject: string; is_read: boolean; created_at: string }[]).map(
                  (message) => (
                    <li key={message.id} className={`flex items-start justify-between gap-3 px-5 py-3.5 ${message.is_read ? "" : "bg-[#FFF9EF]"}`}>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#5D260B]">
                          {!message.is_read && <span className="mr-2 inline-block size-2 rounded-full bg-[#F57C00]" aria-label="Unread" />}
                          {message.name}
                        </p>
                        <p className="truncate text-xs text-[#795F4D]">{message.subject}</p>
                      </div>
                      <time dateTime={message.created_at} className="shrink-0 text-xs text-[#8C7A61]">
                        {formatTimestamp(message.created_at)}
                      </time>
                    </li>
                  ),
                )}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {session.role === "admin" && (
        <Card className="mt-8">
          <div className="flex items-center justify-between gap-3 border-b border-[#F2E8DA] px-5 py-4">
            <h2 className="flex items-center gap-2 font-serif text-xl text-[#5D260B]">
              <ScrollText className="size-5 text-[#F57C00]" aria-hidden="true" /> Recent activity
            </h2>
            <Link href="/admin/audit" className="text-xs font-bold uppercase tracking-wider text-[#E65100] hover:underline">
              Open audit log
            </Link>
          </div>
          {activity.error ? (
            <p className="px-5 py-6 text-sm text-[#795F4D]">Activity isn&apos;t available yet. The portal operations migration needs to be applied first.</p>
          ) : !activity.data?.length ? (
            <div className="p-5">
              <EmptyState title="No activity recorded yet" message="Reservation, message, menu and role changes made in the portal are listed here." />
            </div>
          ) : (
            <ul className="divide-y divide-[#F2E8DA]">
              {(activity.data as unknown as AuditRow[]).map((entry) => {
                const text = describeAudit(entry);
                return (
                  <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#5D260B]">{text.title}</p>
                      <p className="text-xs text-[#795F4D]">
                        {text.detail ? `${text.detail} · ` : ""}
                        {entry.actor_name || entry.actor_email || "Deleted account"}
                      </p>
                    </div>
                    <time dateTime={entry.created_at} className="shrink-0 text-xs text-[#8C7A61]">
                      {formatTimestamp(entry.created_at)}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

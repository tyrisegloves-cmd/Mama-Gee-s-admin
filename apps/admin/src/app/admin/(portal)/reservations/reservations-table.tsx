"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { runPortalFunction } from "@/lib/portal-api";
import { formatDateOnly, formatTimestamp } from "@/lib/format";
import { isReservationStatus, RESERVATION_STATUSES, RESERVATION_STATUS_LABELS, type ReservationRow, type ReservationStatus } from "@/lib/portal-types";
import { ConfirmDialog, Modal } from "@/components/portal/overlay";
import { useToast } from "@/components/portal/toast";
import { Badge, Button, EmptyState, Pager, StatusBadge, inputClass } from "@/components/portal/ui";

type Props = {
  rows: ReservationRow[];
  role: "admin" | "staff";
  total: number;
  page: number;
  pageSize: number;
  hasFilters: boolean;
  query: { q: string; status: string; date: string };
};

function guestName(row: ReservationRow) {
  return [row.first_name, row.last_name].filter(Boolean).join(" ") || "Unnamed guest";
}

export function ReservationsTable({ rows, role, total, page, pageSize, hasFilters, query }: Props) {
  const router = useRouter();
  const { push } = useToast();
  const [selected, setSelected] = useState<ReservationRow | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ReservationRow | null>(null);
  // Shown immediately after a successful change, until the refreshed rows arrive.
  const [optimistic, setOptimistic] = useState<{ id: string; from: ReservationStatus; to: ReservationStatus } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function statusOf(row: ReservationRow): ReservationStatus {
    return optimistic && optimistic.id === row.id && (row.status === optimistic.from || row.status === optimistic.to) ? optimistic.to : row.status;
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title={hasFilters ? "No reservations match" : "No reservations yet"}
        message={hasFilters ? "Try a different search term or clear the filters." : "New table requests from the website will appear here."}
      />
    );
  }

  function closeDialogs() {
    setSelected(null);
    setConfirmDelete(null);
  }

  async function changeStatus(row: ReservationRow, next: ReservationStatus) {
    if (busyId || next === statusOf(row)) return;
    setBusyId(row.id);
    const result = await runPortalFunction("portal_set_reservation_status", { p_reservation_id: row.id, p_status: next });
    setBusyId(null);
    if (result.ok) {
      setOptimistic({ id: row.id, from: row.status, to: next });
      push({ title: "Reservation updated", description: `${guestName(row)} is now ${RESERVATION_STATUS_LABELS[next].toLowerCase()}.` });
      router.refresh();
    } else {
      push({ title: "Reservation not updated", description: result.message, tone: "error" });
    }
  }

  async function deleteReservation() {
    const row = confirmDelete;
    if (!row || busyId) return;
    setBusyId(row.id);
    const { error } = await createClient().from("reservations").delete().eq("id", row.id);
    setBusyId(null);
    if (error) {
      push({ title: "Reservation not deleted", description: "You don't have permission to delete this reservation.", tone: "error" });
      return;
    }
    closeDialogs();
    push({ title: "Reservation deleted", description: `${guestName(row)}'s reservation was removed.` });
    router.refresh();
  }

  function statusSelect(row: ReservationRow, id?: string) {
    const value = statusOf(row);
    const disabled = busyId === row.id;
    return (
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          if (isReservationStatus(next)) void changeStatus(row, next);
        }}
        aria-label={`Status for ${guestName(row)}`}
        className={`${inputClass} ${id ? "" : "w-auto py-1.5 pl-2 text-xs font-bold"} ${disabled ? "opacity-60" : ""}`}
      >
        {RESERVATION_STATUSES.map((status) => (
          <option key={status} value={status}>
            {RESERVATION_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
    );
  }

  const selectedStatus = selected ? statusOf(selected) : null;

  return (
    <>
      <ul className="overflow-hidden rounded-2xl border border-[#EFE4D3] bg-white shadow-[0_4px_20px_rgba(93,38,11,0.05)]">
        <li aria-hidden="true" className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] gap-4 border-b border-[#F2E8DA] bg-[#FFF9EF] px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-[#8C7A61] md:grid">
          <span>Guest</span>
          <span>Date &amp; time</span>
          <span>Contact</span>
          <span>Status</span>
        </li>
        {rows.map((row) => {
          const pending = statusOf(row) === "pending";
          return (
            <li
              key={row.id}
              className={`grid gap-3 border-b border-[#F2E8DA] px-5 py-4 last:border-b-0 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center md:gap-4 ${
                pending ? "border-l-4 border-l-[#F57C00] bg-[#FFFBF3]" : "border-l-4 border-l-transparent"
              }`}
            >
              <button
                type="button"
                onClick={() => setSelected(row)}
                className="min-w-0 rounded-lg text-left transition-colors hover:text-[#E65100] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F57C00]"
              >
                <span className="flex items-center gap-2">
                  <span className="truncate font-bold text-[#4A2410]">{guestName(row)}</span>
                  {pending && <Badge tone="warning">Pending</Badge>}
                </span>
                <span className="mt-0.5 block text-xs text-[#88715D]">{row.guests} {row.guests === 1 ? "guest" : "guests"}</span>
              </button>
              <p className="text-sm text-[#4A2410]">
                <span className="font-semibold">{formatDateOnly(row.reservation_date)}</span>
                <span className="text-[#795F4D]"> · {row.reservation_time}</span>
              </p>
              <p className="min-w-0 text-xs leading-5 text-[#795F4D]">
                <span className="block truncate">{row.email || "No email"}</span>
                <span className="block">{row.phone || "No phone"}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {statusSelect(row)}
                <Button variant="ghost" size="sm" onClick={() => setSelected(row)}>
                  Details
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <Pager page={page} pageSize={pageSize} total={total} base="/admin/reservations" query={query} />

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? guestName(selected) : "Reservation"}
        description={selected ? `Received ${formatTimestamp(selected.created_at)}` : undefined}
        footer={
          <>
            {selected && role === "admin" && (
              <Button variant="danger" onClick={() => setConfirmDelete(selected)} disabled={busyId === selected.id}>
                Delete
              </Button>
            )}
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Close
            </Button>
          </>
        }
      >
        {selected && (
          <div className="grid gap-5">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Date</dt>
                <dd className="mt-1 font-semibold text-[#4A2410]">{formatDateOnly(selected.reservation_date)}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Time</dt>
                <dd className="mt-1 font-semibold text-[#4A2410]">{selected.reservation_time}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Guests</dt>
                <dd className="mt-1 font-semibold text-[#4A2410]">{selected.guests}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={selectedStatus ?? ""} />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Email</dt>
                <dd className="mt-1 break-words text-[#4A2410]">{selected.email || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Phone</dt>
                <dd className="mt-1 text-[#4A2410]">{selected.phone || "Not provided"}</dd>
              </div>
            </dl>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Notes from the guest</p>
              <p className="mt-1 rounded-xl bg-[#FFF9EF] px-4 py-3 text-sm leading-6 text-[#795F4D]">{selected.notes?.trim() || "No notes were added."}</p>
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="modal-reservation-status" className="text-xs font-bold uppercase tracking-wider text-[#795F4D]">
                Update status
              </label>
              {statusSelect(selected, "modal-reservation-status")}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDelete !== null}
        title="Delete this reservation?"
        message={confirmDelete ? `The reservation for ${guestName(confirmDelete)} on ${formatDateOnly(confirmDelete.reservation_date)} will be permanently removed. This cannot be undone.` : ""}
        confirmLabel="Delete reservation"
        busy={busyId !== null}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={deleteReservation}
      />
    </>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { runPortalFunction } from "@/lib/portal-api";
import { formatTimestamp } from "@/lib/format";
import type { MessageRow } from "@/lib/portal-types";
import { Modal } from "@/components/portal/overlay";
import { useToast } from "@/components/portal/toast";
import { Button, EmptyState, Pager } from "@/components/portal/ui";

type Props = {
  rows: MessageRow[];
  total: number;
  page: number;
  pageSize: number;
  hasFilters: boolean;
  filter: string;
  query: { q: string; filter: string };
};

/** Text shown in the list before the message is opened. */
function preview(message: string) {
  const text = message.replace(/\s+/g, " ").trim();
  return text.length > 140 ? `${text.slice(0, 140)}…` : text;
}

export function MessagesList({ rows, total, page, pageSize, hasFilters, query }: Props) {
  const router = useRouter();
  const { push } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Applied instantly after a successful toggle, until the refreshed rows arrive.
  const [optimistic, setOptimistic] = useState<{ id: string; from: boolean; to: boolean } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const selected = rows.find((row) => row.id === selectedId) ?? null;

  if (rows.length === 0) {
    return (
      <EmptyState
        title={hasFilters ? "No messages found" : "No messages yet"}
        message={hasFilters ? "Try a different search or filter." : "Messages from the website's contact form will appear here."}
      />
    );
  }

  function isRead(row: MessageRow) {
    return optimistic && optimistic.id === row.id && (row.is_read === optimistic.from || row.is_read === optimistic.to) ? optimistic.to : row.is_read;
  }

  async function setRead(row: MessageRow, next: boolean) {
    if (busyId || next === isRead(row)) return;
    setBusyId(row.id);
    const result = await runPortalFunction("portal_set_message_read", { p_message_id: row.id, p_is_read: next });
    setBusyId(null);
    if (result.ok) {
      setOptimistic({ id: row.id, from: row.is_read, to: next });
      push({ title: next ? "Marked as read" : "Marked as unread", description: next ? "The message stays in your Read list." : "The message is back in your Unread list." });
      router.refresh();
    } else {
      push({ title: "Message not updated", description: result.message, tone: "error" });
    }
  }

  function toggleLabel(row: MessageRow) {
    return isRead(row) ? "Mark unread" : "Mark read";
  }

  return (
    <>
      <ul className="overflow-hidden rounded-2xl border border-[#EFE4D3] bg-white shadow-[0_4px_20px_rgba(93,38,11,0.05)]">
        {rows.map((row) => {
          const read = isRead(row);
          const busy = busyId === row.id;
          return (
            <li
              key={row.id}
              className={`grid gap-3 border-b border-[#F2E8DA] px-5 py-4 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4 ${
                read ? "border-l-4 border-l-transparent" : "border-l-4 border-l-[#F57C00] bg-[#FFFBF3]"
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedId(row.id)}
                className="min-w-0 rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F57C00]"
              >
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className={`truncate text-sm ${read ? "font-semibold text-[#4A2410]" : "font-bold text-[#4A2410]"}`}>{row.name}</span>
                  {!read && <span className="rounded-full bg-[#F57C00] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">New</span>}
                  <span className="text-xs text-[#88715D]">{formatTimestamp(row.created_at)}</span>
                </span>
                <span className={`mt-0.5 block truncate text-sm ${read ? "text-[#795F4D]" : "font-semibold text-[#5D260B]"}`}>{row.subject || "(no subject)"}</span>
                <span className="block truncate text-xs text-[#88715D]">{preview(row.message)}</span>
              </button>
              <Button variant="secondary" size="sm" onClick={() => setRead(row, !read)} disabled={busy}>
                {toggleLabel(row)}
              </Button>
            </li>
          );
        })}
      </ul>

      <Pager page={page} pageSize={pageSize} total={total} base="/admin/messages" query={query} />

      <Modal
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        title={selected ? selected.subject || "(no subject)" : "Message"}
        description={selected ? `From ${selected.name} · ${formatTimestamp(selected.created_at)}` : undefined}
        footer={
          <>
            {selected && (
              <Button variant="secondary" onClick={() => setRead(selected, !isRead(selected))} disabled={busyId !== null}>
                {toggleLabel(selected)}
              </Button>
            )}
            <Button onClick={() => setSelectedId(null)}>Close</Button>
          </>
        }
      >
        {selected && (
          <div className="grid gap-5">
            <dl className="grid gap-4 rounded-xl bg-[#FFF9EF] p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Sender</dt>
                <dd className="mt-1 font-semibold text-[#4A2410]">{rowOrUnknown(selected.name)}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Email</dt>
                <dd className="mt-1 break-words text-[#4A2410]">{rowOrUnknown(selected.email)}</dd>
              </div>
            </dl>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Message</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-[#4A2410]">{selected.message}</p>
            </div>
            <p className="text-xs leading-5 text-[#8C7A61]">To reply, contact the sender at {rowOrUnknown(selected.email)} from your own email account.</p>
          </div>
        )}
      </Modal>
    </>
  );
}

function rowOrUnknown(value: string) {
  return value?.trim() || "Not provided";
}

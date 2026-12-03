"use client";

import { useState } from "react";
import { formatDateOnly, formatTimestamp, initials } from "@/lib/format";
import type { CustomerRow } from "@/lib/portal-types";
import { Modal } from "@/components/portal/overlay";
import { Badge, Button, EmptyState } from "@/components/portal/ui";

type Props = { rows: CustomerRow[]; hasSearch: boolean; page: number };

export function CustomersList({ rows, hasSearch, page }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = rows.find((row) => row.id === selectedId) ?? null;

  if (rows.length === 0) {
    return (
      <EmptyState
        title={page > 1 ? "No more customers" : hasSearch ? "No customers match" : "No registered customers yet"}
        message={hasSearch ? "Try a different name, email or phone number." : "Customer accounts appear here after someone signs up on the website."}
      />
    );
  }

  return (
    <>
      <ul className="overflow-hidden rounded-2xl border border-[#EFE4D3] bg-white shadow-[0_4px_20px_rgba(93,38,11,0.05)]">
        {rows.map((row) => (
          <li key={row.id} className="border-b border-[#F2E8DA] last:border-b-0">
            <button
              type="button"
              onClick={() => setSelectedId(row.id)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FFF9EF] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#F57C00]"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#FAF0E4] text-xs font-bold text-[#8C5A00]">
                {initials(row.full_name ?? "", row.email ?? "")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-[#4A2410]">{row.full_name?.trim() || "Unnamed customer"}</span>
                <span className="block truncate text-xs text-[#795F4D]">{row.email || "No email"}</span>
              </span>
              <span className="hidden text-xs text-[#88715D] sm:block">Joined {formatDateOnly(row.created_at)}</span>
              <span className="hidden sm:block">
                {row.email_confirmed_at ? <Badge tone="success">Verified</Badge> : <Badge>Unverified</Badge>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Modal
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        title={selected ? selected.full_name?.trim() || "Unnamed customer" : "Customer"}
        description="Customer account"
        footer={
          <Button variant="secondary" onClick={() => setSelectedId(null)}>
            Close
          </Button>
        }
      >
        {selected && (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Full name</dt>
              <dd className="mt-1 font-semibold text-[#4A2410]">{selected.full_name?.trim() || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Phone</dt>
              <dd className="mt-1 text-[#4A2410]">{selected.phone?.trim() || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Email</dt>
              <dd className="mt-1 break-words text-[#4A2410]">
                {selected.email || "Not available"}
                <span className="ml-2">{selected.email_confirmed_at ? <Badge tone="success">Verified</Badge> : <Badge>Unverified</Badge>}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-[#8C7A61]">Registered</dt>
              <dd className="mt-1 text-[#4A2410]">{formatTimestamp(selected.created_at)}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </>
  );
}

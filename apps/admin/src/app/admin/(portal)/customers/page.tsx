import { Search } from "lucide-react";
import Link from "next/link";
import { RetryButton } from "@/components/portal/retry-button";
import { Button, ErrorState, PageIntro, buildPageHref, inputClass, pagerLinkClass } from "@/components/portal/ui";
import { cleanSearchTerm, readPageParam, readTextParam } from "@/lib/format";
import { requirePortal } from "@/lib/portal";
import type { CustomerRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/server";
import { CustomersList } from "./customers-list";

const PAGE_SIZE = 50;
const BASE = "/admin/customers";

export const dynamic = "force-dynamic";

/**
 * Registered customer accounts (administrators only; requirePortal("admin")
 * enforces it in addition to the database function's own check). Emails come
 * from the sign-in system through portal_list_customers, which also enforces
 * the administrator check — no profile policy is widened for this page.
 */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePortal("admin");
  const params = await searchParams;

  const q = cleanSearchTerm(readTextParam(params.q));
  const page = readPageParam(params.page);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("portal_list_customers", { p_search: q || null, p_limit: PAGE_SIZE + 1, p_offset: (page - 1) * PAGE_SIZE });

  if (error) {
    return (
      <div className="animate-fade-in">
        <PageIntro description="People with a customer account on the website." />
        <ErrorState
          message={
            error.code === "PGRST202"
              ? "Customer accounts need the portal database update to be applied first."
              : "Customer accounts couldn't be loaded."
          }
          action={<RetryButton />}
        />
      </div>
    );
  }

  const all = (data ?? []) as unknown as CustomerRow[];
  const rows = all.slice(0, PAGE_SIZE);
  const hasNext = all.length > PAGE_SIZE;

  return (
    <div className="animate-fade-in">
      <PageIntro description="People with a customer account on the website. Contact details come from the account they created." />

      <form method="get" role="search" className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#B08D5F]" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search customers by name, email or phone"
            aria-label="Search customers"
            className={`${inputClass} pl-9`}
          />
        </div>
        <Button type="submit">Apply</Button>
        {q && (
          <Link href={BASE} className="inline-flex items-center rounded-lg px-3 py-2 text-sm font-bold text-[#795F4D] hover:bg-[#FFF4E2] hover:text-[#5D260B]">
            Reset
          </Link>
        )}
      </form>

      <CustomersList rows={rows} hasSearch={Boolean(q)} page={page} />

      {(page > 1 || hasNext) && (
        <nav aria-label="Pagination" className="mt-4 flex items-center justify-end gap-2">
          {page > 1 ? (
            <Link href={buildPageHref(BASE, { q }, page - 1)} className={pagerLinkClass}>
              Previous
            </Link>
          ) : (
            <span aria-disabled="true" className={`${pagerLinkClass} cursor-not-allowed opacity-50`}>
              Previous
            </span>
          )}
          <span className="px-2 text-xs text-[#795F4D]">Page {page}</span>
          {hasNext ? (
            <Link href={buildPageHref(BASE, { q }, page + 1)} className={pagerLinkClass}>
              Next
            </Link>
          ) : (
            <span aria-disabled="true" className={`${pagerLinkClass} cursor-not-allowed opacity-50`}>
              Next
            </span>
          )}
        </nav>
      )}
    </div>
  );
}

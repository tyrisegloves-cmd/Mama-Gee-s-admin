import { Search } from "lucide-react";
import Link from "next/link";
import { RetryButton } from "@/components/portal/retry-button";
import { Button, ErrorState, FilterLink, inputClass } from "@/components/portal/ui";
import { cleanSearchTerm, readTextParam } from "@/lib/format";
import { requirePortal } from "@/lib/portal";
import { MENU_CATEGORIES, type MenuCategory, type MenuItemRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/server";
import { MenuManager } from "./menu-manager";

const BASE = "/admin/menu";

export const dynamic = "force-dynamic";

/**
 * Menu management. Every item is listed, including unavailable ones.
 * Administrators create, edit and delete through the existing admin-only
 * RLS policies; both roles change availability through the
 * portal_set_menu_availability database operation.
 */
export default async function MenuPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePortal();
  const params = await searchParams;

  const q = cleanSearchTerm(readTextParam(params.q));
  const rawCategory = readTextParam(params.category);
  const category = (MENU_CATEGORIES as string[]).includes(rawCategory) ? rawCategory : "";

  const supabase = await createClient();
  let query = supabase.from("menu_items").select("*");
  if (q) query = query.or(`name.ilike.*${q}*,description.ilike.*${q}*`);
  if (category) query = query.eq("category", category);
  const { data, error } = await query.order("sort_order").order("name");

  function chipHref(nextCategory: string) {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (nextCategory) search.set("category", nextCategory);
    const text = search.toString();
    return text ? `${BASE}?${text}` : BASE;
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-4 flex flex-wrap gap-2">
        <FilterLink href={chipHref("")} active={!category}>
          All dishes
        </FilterLink>
        {MENU_CATEGORIES.map((value) => (
          <FilterLink key={value} href={chipHref(value)} active={category === value}>
            {value}
          </FilterLink>
        ))}
      </div>

      <form method="get" role="search" className="mb-6 flex flex-wrap items-center gap-3">
        <input type="hidden" name="category" value={category} />
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#B08D5F]" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search dishes by name or description"
            aria-label="Search menu items"
            className={`${inputClass} pl-9`}
          />
        </div>
        <Button type="submit">Apply</Button>
        {(q || category) && (
          <Link href={BASE} className="inline-flex items-center rounded-lg px-3 py-2 text-sm font-bold text-[#795F4D] hover:bg-[#FFF4E2] hover:text-[#5D260B]">
            Reset
          </Link>
        )}
      </form>

      {error ? (
        <ErrorState message="Menu items couldn't be loaded." action={<RetryButton />} />
      ) : (
        <MenuManager
          rows={(data ?? []) as unknown as MenuItemRow[]}
          role={session.role}
          hasFilters={Boolean(q || category)}
        />
      )}
    </div>
  );
}

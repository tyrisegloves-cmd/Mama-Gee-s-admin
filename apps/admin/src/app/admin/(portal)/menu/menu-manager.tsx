"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { runPortalFunction } from "@/lib/portal-api";
import { formatCedis } from "@/lib/format";
import { DIETARY_LABELS, DIETARY_TAGS, MENU_CATEGORIES, type DietaryTag, type MenuCategory, type MenuItemRow } from "@/lib/portal-types";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog, Modal } from "@/components/portal/overlay";
import { useToast } from "@/components/portal/toast";
import { Button, EmptyState, Field, PageIntro, inputClass, labelClass } from "@/components/portal/ui";

type Props = {
  rows: MenuItemRow[];
  role: "admin" | "staff";
  hasFilters: boolean;
};

type Draft = {
  name: string;
  description: string;
  price: string;
  category: MenuCategory;
  image_url: string;
  dietary: DietaryTag[];
  is_featured: boolean;
  is_available: boolean;
  sort_order: string;
};

type ItemValues = {
  name: string;
  description: string;
  price: number;
  category: MenuCategory;
  image_url: string | null;
  dietary: string[];
  is_featured: boolean;
  is_available: boolean;
  sort_order: number;
};

type Editor = { mode: "create" } | { mode: "edit"; item: MenuItemRow };

const emptyDraft: Draft = { name: "", description: "", price: "", category: "Mains", image_url: "", dietary: [], is_featured: false, is_available: true, sort_order: "0" };

function isDietaryTag(value: string): value is DietaryTag {
  return (DIETARY_TAGS as string[]).includes(value);
}

function draftFrom(item: MenuItemRow): Draft {
  return {
    name: item.name,
    description: item.description,
    price: Number(item.price).toFixed(2),
    category: item.category,
    image_url: item.image_url ?? "",
    dietary: (item.dietary ?? []).filter(isDietaryTag),
    is_featured: item.is_featured,
    is_available: item.is_available,
    sort_order: String(item.sort_order ?? 0),
  };
}

/** Mirrors the menu_items column rules so bad input never reaches the database. */
function toValues(draft: Draft, untouchedTags: string[]): { ok: true; values: ItemValues } | { ok: false; message: string } {
  const name = draft.name.trim();
  const description = draft.description.trim();
  const image_url = draft.image_url.trim();
  const price = Number(draft.price.replace(/,/g, ""));
  const sort_order = Number(draft.sort_order);

  if (!name || name.length > 120) return { ok: false, message: "Enter a dish name of 120 characters or fewer." };
  if (description.length > 1000) return { ok: false, message: "Keep the description under 1,000 characters." };
  if (draft.price.trim() === "" || !Number.isFinite(price) || price < 0 || price > 999999.99) {
    return { ok: false, message: "Enter a price in Ghana cedis between 0 and 999,999.99." };
  }
  if (image_url && image_url.length > 2048) return { ok: false, message: "The image address is too long." };
  if (image_url && !/^(https?:\/\/\S+$|\/\S+$)/i.test(image_url)) {
    return { ok: false, message: "The image address must be a full web address (starting with https://) or a site path (starting with /)." };
  }
  if (!Number.isInteger(sort_order) || sort_order < 0) return { ok: false, message: "Sort order must be a whole number of 0 or more." };

  return {
    ok: true,
    values: {
      name,
      description,
      price: Math.round(price * 100) / 100,
      category: draft.category,
      image_url: image_url || null,
      dietary: [...untouchedTags, ...draft.dietary],
      is_featured: draft.is_featured,
      is_available: draft.is_available,
      sort_order,
    },
  };
}

function describeSaveError(code: string | undefined) {
  if (code === "42501") return "You don't have permission to change menu items.";
  if (code === "23514") return "A value doesn't meet the menu rules. Check the name, price and category.";
  return "The dish wasn't saved. Please try again.";
}

/** Dish photo with a branded placeholder when none is set or the address fails to load. */
function DishImage({ item, className }: { item: MenuItemRow; className?: string }) {
  const [failed, setFailed] = useState(false);
  const showImage = item.image_url && !failed;
  return (
    <div className={`relative overflow-hidden rounded-xl bg-[#FAF0E4] ${className ?? ""}`}>
      {showImage ? (
        <Image
          src={item.image_url ?? ""}
          alt={item.name}
          unoptimized
          fill
          sizes="96px"
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="grid size-full place-items-center text-[#D9B98C]">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-7" aria-hidden="true">
            <path d="M12 3v7m0 0c-2.5 0-4-1.8-4-4.5M12 10c2.5 0 4-1.8 4-4.5M5 21c0-4 3-7 7-7s7 3 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}
    </div>
  );
}

/** Live photo preview while typing an address. */
function DraftPreview({ src }: { src: string }) {
  const [failedFor, setFailedFor] = useState("");
  const address = /^(https?:\/\/\S+$|\/\S+$)/i.test(src) ? src : "";
  return (
    <div className="relative size-24 overflow-hidden rounded-xl bg-[#FAF0E4]" aria-label="Photo preview">
      {address && failedFor !== address ? (
        <Image src={address} alt="" unoptimized fill sizes="96px" className="object-cover" onError={() => setFailedFor(address)} />
      ) : (
        <div className="grid size-full place-items-center text-[10px] font-bold uppercase tracking-wider text-[#B08D5F]">
          {src ? "No preview" : "No photo"}
        </div>
      )}
    </div>
  );
}

export function MenuManager({ rows, role, hasFilters }: Props) {
  const router = useRouter();
  const { push } = useToast();
  const isAdmin = role === "admin";

  const [editor, setEditor] = useState<Editor | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<MenuItemRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Applied instantly after a successful change, until the refreshed rows arrive.
  const [edits, setEdits] = useState<Record<string, Partial<MenuItemRow> | "deleted">>({});

  const items = rows
    .filter((item) => edits[item.id] !== "deleted")
    .map((item) => {
      const edit = edits[item.id];
      return edit && edit !== "deleted" ? { ...item, ...edit } : item;
    });

  function openEditor(next: Editor) {
    setFormError("");
    setDraft(next.mode === "edit" ? draftFrom(next.item) : emptyDraft);
    setEditor(next);
  }

  function closeEditor() {
    if (saving) return;
    setEditor(null);
  }

  function toggleTag(tag: DietaryTag) {
    setDraft((current) => ({
      ...current,
      dietary: current.dietary.includes(tag) ? current.dietary.filter((value) => value !== tag) : [...current.dietary, tag],
    }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const untouchedTags = editor.mode === "edit" ? (editor.item.dietary ?? []).filter((tag) => !isDietaryTag(tag)) : [];
    const result = toValues(draft, untouchedTags);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    setSaving(true);
    setFormError("");
    const supabase = createClient();
    const saved =
      editor.mode === "create"
        ? await supabase.from("menu_items").insert(result.values).select("id").maybeSingle()
        : await supabase.from("menu_items").update(result.values).eq("id", editor.item.id).select("id").maybeSingle();
    setSaving(false);

    if (saved.error) {
      setFormError(describeSaveError(saved.error.code));
      return;
    }
    if (editor.mode === "edit") {
      setEdits((current) => ({ ...current, [editor.item.id]: result.values }));
    }
    push({
      title: editor.mode === "create" ? "Dish added" : "Dish updated",
      description: `${result.values.name} · ${formatCedis(result.values.price)}`,
    });
    setEditor(null);
    router.refresh();
  }

  async function toggleAvailability(item: MenuItemRow) {
    if (busyId) return;
    const next = !item.is_available;
    setBusyId(item.id);
    const result = await runPortalFunction("portal_set_menu_availability", { p_item_id: item.id, p_available: next });
    setBusyId(null);
    if (result.ok) {
      setEdits((current) => {
        const prior = current[item.id];
        return { ...current, [item.id]: { ...(prior && prior !== "deleted" ? prior : {}), is_available: next } };
      });
      push({ title: next ? "Dish available" : "Dish unavailable", description: next ? `${item.name} is back on the public menu.` : `${item.name} is hidden from the public menu.` });
      router.refresh();
    } else {
      push({ title: "Availability not changed", description: result.message, tone: "error" });
    }
  }

  async function deleteItem() {
    const item = confirmDelete;
    if (!item || busyId) return;
    setBusyId(item.id);
    const { error } = await createClient().from("menu_items").delete().eq("id", item.id);
    setBusyId(null);
    if (error) {
      push({ title: "Dish not deleted", description: describeSaveError(error.code), tone: "error" });
      return;
    }
    setEdits((current) => ({ ...current, [item.id]: "deleted" }));
    setConfirmDelete(null);
    push({ title: "Dish deleted", description: `${item.name} was removed from the menu.` });
    router.refresh();
  }

  const unavailableCount = items.filter((item) => !item.is_available).length;

  return (
    <>
      <PageIntro
        description={
          isAdmin
            ? "Add, edit and retire dishes. Unavailable dishes stay listed here but are hidden from the public menu."
            : "Switch dishes on or off. Unavailable dishes stay listed here but are hidden from the public menu."
        }
        actions={
          isAdmin ? (
            <Button onClick={() => openEditor({ mode: "create" })}>Add dish</Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No dishes match" : "No dishes yet"}
          message={hasFilters ? "Try a different search or category." : isAdmin ? "Add your first dish to see it on the public menu." : "Dishes will appear here once an administrator adds them."}
          action={hasFilters ? <Button variant="secondary" onClick={() => router.push("/admin/menu")}>Clear filters</Button> : undefined}
        />
      ) : (
        <>
          {unavailableCount > 0 && (
            <p className="mb-3 text-xs font-semibold text-[#795F4D]">
              {unavailableCount} {unavailableCount === 1 ? "dish is" : "dishes are"} currently unavailable.
            </p>
          )}
          <ul className="grid gap-4 md:grid-cols-2">
            {items.map((item) => {
              const busy = busyId === item.id;
              return (
                <li key={item.id} className={`flex gap-4 rounded-2xl border bg-white p-4 shadow-[0_4px_20px_rgba(93,38,11,0.05)] ${item.is_available ? "border-[#EFE4D3]" : "border-[#E8DFD2] bg-[#FFF9EF]"}`}>
                  <DishImage item={item} className="size-20 shrink-0 sm:size-24" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#FFF4E2] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B35C00]">{item.category}</span>
                      {item.is_featured && <span className="rounded-full bg-[#FFB300]/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8C5A00]">Featured</span>}
                      {!item.is_available && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-700">Unavailable</span>}
                      {item.dietary?.map((tag) => (
                        <span
                          key={tag}
                          title={DIETARY_LABELS[tag as DietaryTag] ?? "Dietary tag"}
                          className="rounded-full border border-[#CFE3D2] bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3">
                      <h3 className="font-serif text-xl leading-tight text-[#4A2410]">{item.name}</h3>
                      <p className="text-sm font-bold text-[#B35C00]">{formatCedis(item.price)}</p>
                    </div>
                    {item.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#795F4D]">{item.description}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.is_available}
                        aria-label={`${item.name} available`}
                        disabled={busy}
                        onClick={() => toggleAvailability(item)}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F57C00] disabled:opacity-60 ${
                          item.is_available ? "bg-emerald-600" : "bg-[#D9CBB6]"
                        }`}
                      >
                        <span
                          className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${item.is_available ? "translate-x-5" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                      <span className="text-xs font-semibold text-[#795F4D]">{item.is_available ? "On the menu" : "Off the menu"}</span>
                      {isAdmin && (
                        <span className="ml-auto flex items-center gap-2">
                          <Button variant="secondary" size="sm" onClick={() => openEditor({ mode: "edit", item })}>
                            Edit
                          </Button>
                          <Button variant="danger" size="sm" onClick={() => setConfirmDelete(item)} disabled={busy}>
                            Delete
                          </Button>
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Modal
        open={editor !== null}
        onClose={closeEditor}
        title={editor?.mode === "edit" ? "Edit dish" : "Add dish"}
        description={editor?.mode === "edit" ? editor.item.name : "New dishes appear on the public menu straight away when marked available."}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeEditor} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="dish-form" disabled={saving}>
              {saving ? "Saving…" : editor?.mode === "edit" ? "Save changes" : "Add dish"}
            </Button>
          </>
        }
      >
        <form id="dish-form" onSubmit={save} noValidate className="grid gap-4">
          {formError && (
            <p role="alert" className="rounded-lg border border-[#a83d4a]/25 bg-[#a83d4a]/5 px-3 py-2 text-sm font-semibold text-[#a83d4a]">
              {formError}
            </p>
          )}
          <Field label="Dish name" htmlFor="dish-name">
            <input
              id="dish-name"
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              maxLength={120}
              required
              className={inputClass}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Price (GH₵)" htmlFor="dish-price">
              <input
                id="dish-price"
                type="number"
                inputMode="decimal"
                min="0"
                max="999999.99"
                step="0.01"
                value={draft.price}
                onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                required
                className={inputClass}
              />
            </Field>
            <Field label="Category" htmlFor="dish-category">
              <select id="dish-category" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as MenuCategory })} className={inputClass}>
                {MENU_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Sort order" htmlFor="dish-sort" hint="Lower numbers are listed first.">
              <input
                id="dish-sort"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={draft.sort_order}
                onChange={(event) => setDraft({ ...draft, sort_order: event.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_96px] sm:items-end">
            <Field label="Photo address" htmlFor="dish-image" hint="Paste the web address of a photo, e.g. https://…/jollof.jpg. Leave blank for no photo.">
              <input
                id="dish-image"
                type="url"
                value={draft.image_url}
                onChange={(event) => setDraft({ ...draft, image_url: event.target.value })}
                maxLength={2048}
                placeholder="https://"
                className={inputClass}
              />
            </Field>
            <DraftPreview src={draft.image_url.trim()} />
          </div>
          <Field label="Description" htmlFor="dish-description">
            <textarea
              id="dish-description"
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              maxLength={1000}
              rows={3}
              className={`${inputClass} h-auto py-2 leading-6`}
            />
          </Field>
          <fieldset className="grid gap-1.5">
            <legend className={labelClass}>Dietary tags</legend>
            <div className="flex flex-wrap gap-2">
              {DIETARY_TAGS.map((tag) => {
                const active = draft.dietary.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTag(tag)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                      active ? "border-emerald-600 bg-emerald-600 text-white" : "border-[#E8DFD2] bg-white text-[#795F4D] hover:border-emerald-500"
                    }`}
                  >
                    {tag} · {DIETARY_LABELS[tag]}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#5D260B]">
              <input
                type="checkbox"
                checked={draft.is_available}
                onChange={(event) => setDraft({ ...draft, is_available: event.target.checked })}
                className="size-4 accent-[#F57C00]"
              />
              Available on the public menu
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#5D260B]">
              <input
                type="checkbox"
                checked={draft.is_featured}
                onChange={(event) => setDraft({ ...draft, is_featured: event.target.checked })}
                className="size-4 accent-[#F57C00]"
              />
              Featured
            </label>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmDelete !== null}
        title="Delete this dish?"
        message={confirmDelete ? `"${confirmDelete.name}" will be removed from the menu permanently. Existing orders keep their own copy of the dish.` : ""}
        confirmLabel="Delete dish"
        busy={busyId !== null}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={deleteItem}
      />
    </>
  );
}

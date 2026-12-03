import type { AuditRow } from "@/lib/portal-types";
import { RESERVATION_STATUS_LABELS } from "@/lib/portal-types";

type AuditText = { title: string; detail?: string };

/** Turns an audit record into a short human-readable description. */
export function describeAudit(row: AuditRow): AuditText {
  const meta = row.metadata ?? {};
  switch (row.action) {
    case "reservation.create":
      return { title: "New reservation request" };
    case "reservation.status_update":
      return {
        title: "Reservation status changed",
        detail: `${label(meta.old_status)} → ${label(meta.new_status)}`,
      };
    case "reservation.delete":
      return { title: "Reservation deleted", detail: meta.reservation_date ? `For ${meta.reservation_date}` : undefined };
    case "contact.read_toggle":
      return { title: meta.is_read ? "Message marked as read" : "Message marked as unread" };
    case "menu.availability_update":
      return { title: meta.is_available ? "Menu item made available" : "Menu item made unavailable" };
    case "menu.update":
      return { title: "Menu item details updated", detail: changedFields(meta).join(", ") };
    case "menu_item.create":
      return { title: "Menu item created", detail: text(meta.name) };
    case "menu_item.delete":
      return { title: "Menu item deleted", detail: text(meta.name) };
    case "profile.role_update":
      return { title: "Account role changed", detail: `Set to ${text(meta.new_role)}` };
    default:
      return { title: row.action };
  }
}

const FIELD_LABELS: Record<string, string> = {
  name: "name",
  price: "price",
  category: "category",
  is_featured: "featured status",
  is_available: "availability",
  sort_order: "sort order",
  description: "description",
};

function changedFields(meta: Record<string, unknown>): string[] {
  return Object.keys(FIELD_LABELS).filter((key) => key in meta).map((key) => FIELD_LABELS[key]);
}

function label(value: unknown): string {
  return typeof value === "string" ? RESERVATION_STATUS_LABELS[value as keyof typeof RESERVATION_STATUS_LABELS] ?? value : "—";
}

function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

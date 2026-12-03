export type ReservationStatus = "pending" | "confirmed" | "cancelled" | "completed";

export const RESERVATION_STATUSES: ReservationStatus[] = ["pending", "confirmed", "cancelled", "completed"];

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
};

export function isReservationStatus(value: string): value is ReservationStatus {
  return (RESERVATION_STATUSES as string[]).includes(value);
}

export type ReservationRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  reservation_date: string;
  reservation_time: string;
  guests: number;
  notes: string | null;
  status: ReservationStatus;
  created_at: string;
};

export type MessageRow = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

export type MenuCategory = "Starters" | "Mains" | "Desserts" | "Drinks";

export const MENU_CATEGORIES: MenuCategory[] = ["Starters", "Mains", "Desserts", "Drinks"];

export type DietaryTag = "VG" | "GF" | "V" | "0%";

export const DIETARY_TAGS: DietaryTag[] = ["VG", "GF", "V", "0%"];

export const DIETARY_LABELS: Record<DietaryTag, string> = {
  VG: "Vegan",
  GF: "Gluten-free",
  V: "Vegetarian",
  "0%": "Alcohol-free",
};

export type MenuItemRow = {
  id: string;
  name: string;
  description: string;
  price: number | string;
  category: MenuCategory;
  image_url: string | null;
  dietary: string[] | null;
  is_featured: boolean;
  is_available: boolean;
  sort_order: number | null;
};

export type CustomerRow = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
  email_confirmed_at: string | null;
};

export type StaffRow = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  role: "staff" | "admin";
  created_at: string;
  last_sign_in_at: string | null;
  banned_until: string | null;
};

export type AuditRow = {
  id: string;
  actor_user_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

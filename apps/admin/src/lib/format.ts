const TIME_ZONE = "Africa/Accra";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });

export function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `${dateFormat.format(date)}, ${timeFormat.format(date)}`;
}

export function formatDateOnly(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

export function formatCedis(price: number | string): string {
  return `GH₵ ${Number(price).toFixed(2)}`;
}

export function initials(name: string, email: string): string {
  const fromName = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
  return (fromName || email.slice(0, 2) || "MG").toUpperCase();
}

/** Removes characters that carry meaning in the API's text filter syntax. */
export function cleanSearchTerm(value: string): string {
  return value.replace(/[,()"\\%]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export function readPageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw);
  return Number.isInteger(page) && page > 0 && page < 10000 ? page : 1;
}

export function readTextParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

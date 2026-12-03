/**
 * Server-side validation helpers for the public API routes.
 *
 * Every field submitted through the reservation and contact forms is
 * validated here regardless of what the browser already checked — client
 * validation is UX, never a security control.
 */

/** Today's date (YYYY-MM-DD) at the restaurant's location — Osu, Accra, Ghana. */
export function todayInAccra(): string {
  // en-CA formats as YYYY-MM-DD; the eatery observes GMT (UTC+0) year-round,
  // but the explicit timezone keeps this correct even if that ever changes.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Accra" }).format(new Date());
}

/** Returns the trimmed string, or null when the value is not a plain string. */
export function asTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim();
}

/** Pragmatic email check: one "@", no whitespace, and a dotted domain. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 180;
}

/**
 * Accepts local Ghanaian numbers (0241234567) and international formats
 * (+233 24 123 4567). Digits, spaces, plus, dashes, parentheses and dots
 * only; 7–40 characters to match the database constraint.
 */
export function isValidPhone(phone: string): boolean {
  return /^[+0-9()\s.\-]{7,40}$/.test(phone) && /\d/.test(phone);
}

/**
 * Matches the reservation form's 12-hour select values ("5:30 PM") and is
 * stricter than the database's format check (hours limited to 1–12).
 */
export function isValidReservationTime(time: string): boolean {
  return /^([1-9]|1[0-2]):[0-5][0-9] (AM|PM)$/.test(time);
}

/** Validates YYYY-MM-DD as a real calendar date not in the past (Accra time). */
export function isValidFutureReservationDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Reject values that do not round-trip (e.g. 2026-02-31).
  if (parsed.toISOString().slice(0, 10) !== date) return false;
  return date >= todayInAccra();
}

/** Strict integer guest count between 1 and 8 ("3.5", "0", "nine" all fail). */
export function parseGuestCount(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > 8) return null;
  return n;
}

type RateLimitEntry = { count: number; resetAt: number };

/**
 * Dependency-free, best-effort damping against repeated submissions from the
 * same client. In-memory only: per server process, reset on restart — it
 * stops accidental double submits and naive abuse, not determined attackers.
 */
const rateLimitBuckets = new Map<string, RateLimitEntry>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateLimitBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

/** Best-effort client key for rate limiting (proxy chain aware). */
export function clientKey(request: Request, scope: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return `${scope}:${ip}`;
}

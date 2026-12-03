/**
 * Validates a user-supplied redirect destination so it can only ever be a
 * relative path on this site. Blocks open redirects such as
 * `?next=https://evil.com`, `?next=//evil.com`, or control characters.
 */
export function safeNextPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (/[\r\n\u0000-\u001f]/.test(raw)) return fallback;
  return raw;
}

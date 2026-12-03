import type { Metadata } from "next";
import { PortalLoginForm } from "./portal-login-form";

// Unlisted administrative entry point: never indexed, not linked from the
// public site, and already excluded via robots.txt (/admin) and the sitemap.
export const metadata: Metadata = {
  title: "Portal Sign In",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  return <PortalLoginForm next={typeof rawNext === "string" ? rawNext : null} />;
}

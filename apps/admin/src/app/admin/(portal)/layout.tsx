import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PortalShell } from "@/components/portal/portal-shell";
import { ToastProvider } from "@/components/portal/toast";
import { getPortalSession } from "@/lib/admin-auth";
import { getUnreadMessageCount } from "@/lib/portal-data";

export const metadata: Metadata = {
  title: "Portal",
  robots: { index: false, follow: false },
};

/**
 * Server-side guard for the portal route group. Only routes INSIDE this
 * group are protected — /admin/login deliberately lives outside it and
 * remains public. The verified database role drives the role-aware shell.
 */
export default async function PortalLayout({ children }: { children: ReactNode }) {
  const session = await getPortalSession();
  if (session.status !== "authenticated") {
    redirect("/admin/login");
  }
  const unreadCount = await getUnreadMessageCount();

  return (
    <ToastProvider>
      <PortalShell role={session.role} name={session.name} email={session.email} unreadCount={unreadCount}>
        {children}
      </PortalShell>
    </ToastProvider>
  );
}

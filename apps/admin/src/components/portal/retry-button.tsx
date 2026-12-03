"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/portal/ui";

/** Re-fetches the current page from the server. */
export function RetryButton() {
  const router = useRouter();
  return <Button onClick={() => router.refresh()}>Try again</Button>;
}

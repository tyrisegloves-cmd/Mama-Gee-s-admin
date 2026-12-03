"use client";

import { Button, ErrorState } from "@/components/portal/ui";

export default function PortalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-2xl py-10">
      <ErrorState
        message="This page couldn't be loaded. Try again — if the problem continues, your session may have expired."
        action={
          <Button onClick={reset} autoFocus>
            Try again
          </Button>
        }
      />
    </div>
  );
}

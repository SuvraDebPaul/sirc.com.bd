// src/app/(dashboard)/admin/error.tsx
// Shown inside the back office when a page fails to load.
"use client";

import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";

export default function AdminError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const code =
    error instanceof Error && "digest" in error ? String(error.digest) : "";
  return (
    <MessagePage
      eyebrow="Something went wrong"
      title="This page didn't load"
      actions={
        <>
          <Button onClick={() => retry()}>Try again</Button>
          <Button asChild variant="outline">
            <a href="/admin">Overview</a>
          </Button>
        </>
      }
    >
      Nothing you saved is lost. Try again in a moment.
      {code ? ` If it keeps happening, note this code: ${code}` : null}
    </MessagePage>
  );
}

// src/app/(public)/error.tsx
// Shown inside the header and footer when a page fails to load.
"use client";

import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";

export default function PageError({ retry }: { retry: () => void }) {
  return (
    <MessagePage
      eyebrow="Something went wrong"
      title="This page didn't load"
      actions={
        <>
          <Button onClick={() => retry()}>Try again</Button>
          <Button asChild variant="outline">
            <a href="/contact">Contact us</a>
          </Button>
        </>
      }
    >
      It is a problem on our side, not yours. Try again in a moment. If it keeps
      happening, call or message us and we&apos;ll help you directly.
    </MessagePage>
  );
}

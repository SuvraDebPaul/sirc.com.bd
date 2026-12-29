// src/components/forms/use-first-error.ts
"use client";

import { useEffect, useRef } from "react";

/**
 * After a failed submit: brings the first wrong box into view with the cursor in it, or the
 * message when no box is to blame. Put the ref on the <form>.
 */
export function useFirstError(state: { status: string }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status !== "error") return;
    const find = (what: string) =>
      form.current?.querySelector<HTMLElement>(what);
    const box = find('[aria-invalid="true"]');
    (box ?? find('[role="alert"]'))?.scrollIntoView({ block: "center" });
    box?.focus({ preventScroll: true });
  }, [state]);
  return form;
}

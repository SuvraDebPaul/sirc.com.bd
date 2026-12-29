// src/components/forms/keep-typed.ts
import { type FormEvent, startTransition } from "react";

/**
 * For a form that keeps what was typed: `<form {...keepTyped(action)}>`. With `action` alone
 * React empties the boxes after every answer, also when something needs fixing. `action` is
 * there for a press before the page is ready: React holds it and sends it a moment later,
 * where the browser would reload the page with everything typed in its address.
 */
export const keepTyped = (action: (data: FormData) => void) => ({
  action,
  onSubmit: (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  },
});

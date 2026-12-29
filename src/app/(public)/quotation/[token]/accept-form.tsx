// src/app/(public)/quotation/[token]/accept-form.tsx
// "Accept this quotation" on the customer's page, with an optional note (PO number,
// delivery instructions).
"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useId } from "react";
import { useSend } from "@/components/forms/use-send";
import { type AcceptState, acceptQuotation } from "./actions";

export function AcceptForm({ token, total }: { token: string; total: string }) {
  const uid = useId();
  const [state, action, pending] = useSend<AcceptState>(
    acceptQuotation,
    {},
    (error, data) => ({ error, note: String(data.get("note") ?? "") }),
  );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <label htmlFor={`${uid}-note`} className="block text-sm font-medium">
        Note for our team{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <textarea
        id={`${uid}-note`}
        name="note"
        rows={3}
        maxLength={500}
        defaultValue={state.note}
        placeholder="e.g. PO number, delivery address or preferred delivery date"
        className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/10"
      />
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="size-4" aria-hidden="true" />
        )}
        Accept quotation ({total})
      </button>
      <p className="text-xs text-muted-foreground">
        This tells our sales team to go ahead. We&apos;ll call you to confirm
        delivery before anything is sent. Payment is cash on delivery unless the
        terms say otherwise.
      </p>
    </form>
  );
}

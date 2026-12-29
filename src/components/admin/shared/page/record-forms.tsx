// src/components/admin/shared/page/record-forms.tsx
// Client forms on the order and lead pages: status buttons and the note box.
"use client";

import { Loader2, Printer } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import {
  type ConfirmOptions,
  useConfirm,
} from "@/components/admin/shared/confirm-dialog";
import { ErrorText } from "@/components/admin/shared/forms/fields";
import { btn } from "@/components/admin/shared/styles";
import { keepTyped } from "@/components/forms/keep-typed";
import {
  type AdminActionState,
  addNote,
  setLeadStatus,
  setOrderStatus,
} from "@/lib/admin/shared/actions";
import { answered } from "@/lib/forms/answered";
import { cn } from "@/lib/utils";

type StatusOption = {
  value: string;
  label: string;
  danger?: boolean;
  /** The usual next one: stands out. */
  main?: boolean;
};

export function StatusButtons({
  kind,
  id,
  options,
  current,
}: {
  kind: "order" | "lead";
  id: string;
  options: StatusOption[];
  /** Leads show every status with the current one highlighted. */
  current?: string;
}) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    answered(kind === "order" ? setOrderStatus : setLeadStatus),
    {},
  );
  const [confirm, confirmDialog] = useConfirm();

  /** Statuses that ask first (cancelling an order, marking a lead as spam). */
  const confirmFor = (o: StatusOption): ConfirmOptions =>
    kind === "order"
      ? {
          title: "Cancel order",
          message: "Cancel this order?",
          tip: "You can reopen a cancelled order later if the customer changes their mind.",
          confirmLabel: "Cancel order",
          cancelLabel: "Keep order",
          tone: "danger",
        }
      : {
          title: `Mark as ${o.label.toLowerCase()}`,
          message: `Mark this lead as ${o.label.toLowerCase()}?`,
          tip: "You can change its status again at any time.",
          confirmLabel: `Mark as ${o.label.toLowerCase()}`,
          tone: "danger",
        };

  if (!options.length) {
    return <p className="text-sm text-muted-foreground">No further changes.</p>;
  }

  return (
    <form
      action={action}
      onSubmit={(e) => {
        const submitter = (e.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement | null;
        const option = options.find(
          (o) => o.danger && o.value === submitter?.value,
        );
        if (!option) return;
        // Ask first; submit the same data (with the clicked status) only after a yes
        e.preventDefault();
        const data = new FormData(e.currentTarget, submitter);
        confirm(confirmFor(option)).then((ok) => {
          if (ok) startTransition(() => action(data));
        });
      }}
    >
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const isCurrent = o.value === current;
          return (
            <button
              key={o.value}
              type="submit"
              name="status"
              value={o.value}
              disabled={pending || isCurrent}
              aria-pressed={current ? isCurrent : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors disabled:cursor-default",
                isCurrent || o.main
                  ? "border-primary bg-primary text-primary-foreground"
                  : o.danger
                    ? "text-destructive hover:border-destructive/40 hover:bg-destructive/5"
                    : "bg-background hover:border-primary/40 hover:bg-primary/5 hover:text-primary",
                o.main && "hover:bg-primary/90",
                pending && !isCurrent && "opacity-60",
              )}
            >
              {o.label}
            </button>
          );
        })}
        {pending ? (
          <Loader2
            className="size-4 animate-spin self-center text-muted-foreground"
            aria-label="Saving"
          />
        ) : null}
      </div>
      <ErrorText className="mt-2">{state.error}</ErrorText>
      {confirmDialog}
    </form>
  );
}

export function NoteForm({
  subject,
  id,
}: {
  subject:
    | "ORDER"
    | "LEAD"
    | "CUSTOMER"
    | "QUOTATION"
    | "INVOICE"
    | "PAYMENT"
    | "DELIVERY"
    | "SUPPLIER"
    | "PURCHASE"
    | "SUPPLIER_PAYMENT"
    | "CREDIT_NOTE"
    | "REFUND"
    | "WARRANTY"
    | "REPAIR";
  id: string;
}) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    answered(addNote),
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} {...keepTyped(action)} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="subject" value={subject} />
      <label htmlFor={`note-${id}`} className="sr-only">
        Add a note
      </label>
      <textarea
        id={`note-${id}`}
        name="note"
        rows={3}
        maxLength={2000}
        required
        placeholder="Add a note: call outcome, price offered, delivery details…"
        className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <div className="flex items-center justify-between gap-3">
        {state.error ? (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        ) : (
          <span className="text-xs text-muted-foreground">
            Visible to staff only.
          </span>
        )}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          <BusyIcon busy={pending} />
          Add note
        </button>
      </div>
    </form>
  );
}

export function PrintButton({ className = btn }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={cn(className, "print:hidden")}
    >
      <Printer className="size-4" aria-hidden="true" />
      Print
    </button>
  );
}

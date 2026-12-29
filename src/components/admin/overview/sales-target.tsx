// src/components/admin/overview/sales-target.tsx
// This month's sales against the target, which an admin sets right here. Sits on the dark
// sales card.
"use client";

import { Pencil } from "lucide-react";
import { useActionState, useState } from "react";
import { btn, input, primary } from "@/components/admin/shared/styles";
import { keepTyped } from "@/components/forms/keep-typed";
import {
  saveSalesTarget,
  type TargetState,
} from "@/lib/admin/overview/target-actions";
import { formatPrice } from "@/lib/catalog/format";
import { dayDate } from "@/lib/dates";
import { answered } from "@/lib/forms/answered";
import { targetProgress } from "@/lib/reports/outlook";
import { cn } from "@/lib/utils";

const monthName = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  month: "long",
});

export function SalesTarget({
  sales,
  target,
  today,
}: {
  sales: number;
  /** 0 when not set. */
  target: number;
  today: string;
}) {
  const [editing, setEditing] = useState(false);
  const [state, action, saving] = useActionState(
    async (prev: TargetState, form: FormData) => {
      const next = await answered(saveSalesTarget)(prev, form);
      if (next.ok) setEditing(false);
      return next;
    },
    {},
  );

  if (editing)
    return (
      <form
        {...keepTyped(action)}
        className="flex flex-wrap items-center gap-2.5 border-t pt-4"
      >
        <label
          htmlFor="sales-target"
          className="font-heading text-sm font-semibold"
        >
          Monthly sales target
        </label>
        <span className="relative w-40">
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-foreground/75"
          >
            ৳
          </span>
          <input
            id="sales-target"
            name="target"
            inputMode="numeric"
            autoComplete="off"
            // biome-ignore lint/a11y/noAutofocus: opened by the button just pressed
            autoFocus
            defaultValue={target ? target.toLocaleString("en-IN") : ""}
            placeholder="15,00,000"
            aria-invalid={state.error ? true : undefined}
            aria-describedby="sales-target-note"
            className={cn(input, "bg-muted pl-7 tabular-nums")}
          />
        </span>
        <button type="submit" disabled={saving} className={primary}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className={cn(btn, "h-10 bg-transparent")}
        >
          Cancel
        </button>
        <p
          id="sales-target-note"
          className={cn(
            "text-sm text-foreground/75",
            state.error && "text-destructive",
          )}
        >
          {state.error ??
            "Without VAT, the same every month. Leave it empty for no target."}
        </p>
      </form>
    );

  if (!target)
    return (
      <section
        aria-label="Sales target"
        className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
      >
        <p className="text-sm text-foreground/75">
          Set a monthly target to follow your progress.
        </p>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={cn(btn, "bg-muted")}
        >
          Set a target
        </button>
      </section>
    );

  const p = targetProgress(sales, target, today);
  const reached = sales >= target;
  return (
    <section
      aria-label="Sales target"
      className="flex items-start gap-3 border-t pt-4"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm">
          <p>
            <span className="font-heading font-semibold">
              {monthName.format(dayDate(today))} target
            </span>
            <span className="ml-2.5 text-foreground/75 tabular-nums">
              <span className="font-semibold text-foreground">
                {Math.floor(p.share)}%
              </span>{" "}
              of {formatPrice(target)}
            </span>
          </p>
          <p className="text-foreground/75 tabular-nums">
            {reached ? (
              <span className="font-medium text-emerald-300">
                Target reached
              </span>
            ) : (
              <>
                <span className="font-medium text-foreground">
                  {formatPrice(p.left)}
                </span>{" "}
                to go,{" "}
                {p.daysLeft === 1 ? "last day" : `${p.daysLeft} days left`}
              </>
            )}
          </p>
        </div>
        <div className="relative mt-2.5">
          <span
            aria-hidden="true"
            className="block h-2 overflow-hidden rounded-full bg-white/15"
          >
            <span
              className={cn(
                "block h-full rounded-full",
                reached ? "bg-emerald-400" : "bg-white",
              )}
              style={{ width: `${Math.max(0, Math.min(100, p.share))}%` }}
            />
          </span>
          {reached ? null : (
            <span
              aria-hidden="true"
              title="Where an even pace would be today"
              className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-[#ff9384]"
              style={{ left: `${p.pace}%` }}
            />
          )}
        </div>
        {reached ? null : (
          <p className="mt-2 text-[13px] text-foreground/75">
            {p.share >= p.pace
              ? "Ahead of an even pace"
              : "Behind an even pace"}
            , which is {Math.round(p.pace)}% by today.
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label="Change the sales target"
        className="-mt-1.5 -mr-2 grid size-9 shrink-0 place-items-center rounded-lg text-foreground/75 outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-4 focus-visible:ring-primary/15"
      >
        <Pencil className="size-4" aria-hidden="true" />
      </button>
    </section>
  );
}

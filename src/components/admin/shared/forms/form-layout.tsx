// src/components/admin/shared/forms/form-layout.tsx
// The create and edit pages: the form's sections on the left, and on the right a dark card
// that stays in view with the running figures and Save. On phones and small laptops the card
// comes last, and a bar at the bottom of the window has the figure and Save instead.
"use client";

import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import {
  heroButton,
  heroPrimary,
} from "@/components/admin/shared/page/record-hero";
import { btn, heroCard, primary } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

export type SummaryRow = {
  label: ReactNode;
  value: ReactNode;
  /** The result of the rows above it. */
  strong?: boolean;
};

type SaveButton = {
  label: string;
  /** Without it, the button submits the form. */
  onClick?: () => void;
};

export function FormLayout({
  children,
  label,
  figure,
  note,
  rows,
  extra,
  save,
  second,
  state,
  problem,
  pending,
  dirty,
  saved,
  disabled,
}: {
  /** The sections. */
  children: ReactNode;
  /** What the card's figure is: "Quotation total". */
  label: string;
  /** An amount, or for forms without one, who it's about. */
  figure: ReactNode;
  note?: ReactNode;
  rows?: (SummaryRow | null | false | 0 | undefined | "")[];
  /** Anything to know before saving. */
  extra?: ReactNode;
  save: SaveButton;
  second?: SaveButton;
  state: { error?: string };
  /** Why it can't be saved yet. */
  problem?: string | null;
  pending: boolean;
  dirty: boolean;
  /** Just saved, for forms that stay open afterwards; or what that did. */
  saved?: boolean | string;
  disabled?: boolean;
}) {
  const shown = (rows ?? []).filter((r): r is SummaryRow => Boolean(r));
  const error = pending ? null : (problem ?? state.error);
  const button = (b: SaveButton, className: string, spin?: boolean) => (
    <button
      type={b.onClick ? "button" : "submit"}
      onClick={b.onClick}
      disabled={pending || disabled}
      className={className}
    >
      <BusyIcon busy={Boolean(spin && pending)} />
      {spin && pending ? "Saving…" : b.label}
    </button>
  );
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-5">{children}</div>

      <aside
        aria-label="Summary"
        className={cn(heroCard, "min-w-0 p-5 xl:sticky xl:top-23")}
      >
        <p className="text-sm text-foreground/75">{label}</p>
        <p className="mt-1 font-heading text-[1.75rem] leading-tight font-semibold tracking-tight break-words tabular-nums">
          {figure}
        </p>
        {note ? (
          <p className="mt-1 text-[13px] text-foreground/70">{note}</p>
        ) : null}
        {shown.length ? (
          <dl className="mt-4 space-y-2 border-t pt-4 text-sm">
            {shown.map((r, i) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed order, no state
                key={i}
                className={cn(
                  "flex justify-between gap-4",
                  r.strong && "border-t pt-2 font-semibold",
                )}
              >
                <dt
                  className={cn("shrink-0", !r.strong && "text-foreground/70")}
                >
                  {r.label}
                </dt>
                <dd className="min-w-0 text-right break-words tabular-nums">
                  {r.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {extra ? (
          <div className="mt-4 space-y-2 border-t pt-4 text-[13px] text-foreground/80">
            {extra}
          </div>
        ) : null}
        <div className="mt-5 grid gap-2 max-xl:hidden">
          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-[13px] font-medium text-red-800"
            >
              {error}
            </p>
          ) : null}
          {button(save, cn(heroPrimary, "w-full"), true)}
          {second ? button(second, cn(heroButton, "w-full")) : null}
          {dirty ? (
            <p className="text-center text-xs text-foreground/65">
              Not saved yet
            </p>
          ) : saved && !pending && !error ? (
            <output className="text-center text-xs font-medium">
              {saved === true ? "Saved" : saved}
            </output>
          ) : null}
        </div>
      </aside>

      <div className="sticky bottom-3 z-20 xl:hidden">
        <div
          className={cn(
            "flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur",
            dirty && "border-amber-500/40",
          )}
        >
          <div className="min-w-0 flex-1 basis-32 text-sm">
            {error ? (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            ) : (
              <>
                <p className="truncate font-semibold tabular-nums">{figure}</p>
                <p className="text-xs text-muted-foreground">
                  {dirty
                    ? "Not saved yet"
                    : saved && !pending
                      ? saved === true
                        ? "Saved"
                        : saved
                      : label}
                </p>
              </>
            )}
          </div>
          {second ? button(second, cn(btn, "h-10 max-sm:order-last")) : null}
          {button(save, primary, true)}
        </div>
      </div>
    </div>
  );
}

/** Brings a part of the form into view, with the cursor in it when it's a box. */
export function goTo(
  id: string,
  /** What makes it appear first. */
  show?: () => void,
) {
  if (show) flushSync(show);
  const el = document.getElementById(id);
  el?.scrollIntoView({ block: "center" });
  if (el?.matches("input, select, textarea, [contenteditable]"))
    el.focus({ preventScroll: true });
}

/** For the card: what isn't filled in yet, each leading to its place in the form. */
export const StillMissing = ({
  gaps,
  id,
  onGo,
}: {
  gaps: { label: string; field: string }[];
  /** The id of a field's box. */
  id: (field: string) => string;
  /** Before going there. */
  onGo?: (field: string) => void;
}) =>
  gaps.length ? (
    <>
      <p>Still missing</p>
      <ul className="flex flex-wrap gap-1.5">
        {gaps.map((g) => (
          <li key={g.label}>
            <button
              type="button"
              onClick={() => goTo(id(g.field), onGo && (() => onGo(g.field)))}
              className="rounded-full bg-white/10 px-2.5 py-1 text-[13px] text-foreground outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-ring"
            >
              {g.label}
            </button>
          </li>
        ))}
      </ul>
    </>
  ) : (
    "Everything is filled in."
  );

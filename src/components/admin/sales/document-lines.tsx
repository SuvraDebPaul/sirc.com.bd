// src/components/admin/sales/document-lines.tsx
// The items of a quotation, invoice or purchase while it is being written: one card per line,
// with the line's own boxes inside.
"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { ErrorText } from "@/components/admin/shared/forms/fields";
import { RowTools } from "@/components/admin/shared/forms/row-tools";

/** The same list with one line moved up or down. */
export function moved<T>(lines: T[], index: number, by: -1 | 1): T[] {
  const next = [...lines];
  const [line] = next.splice(index, 1);
  next.splice(index + by, 0, line);
  return next;
}

export function DocumentLines<L extends { key: string }>({
  lines,
  error,
  onLines,
  onAdd,
  children,
}: {
  lines: L[];
  error?: string;
  /** The lines in a new order, or with one taken out. */
  onLines: (lines: L[]) => void;
  /** Left out when there can't be more. */
  onAdd?: () => void;
  children: (line: L, index: number) => ReactNode;
}) {
  return (
    <div className="-m-5">
      <ErrorText className="border-b border-border/60 px-5 py-3">
        {error}
      </ErrorText>
      <ol className="divide-y divide-border/60">
        {lines.map((l, i) => (
          <li key={l.key} className="space-y-3 p-5">
            <div className="flex min-h-9 items-center justify-between gap-3">
              <h3 className="font-heading text-sm font-semibold tabular-nums">
                Item {i + 1}
              </h3>
              {lines.length > 1 ? (
                <RowTools
                  always
                  name={`item ${i + 1}`}
                  first={i === 0}
                  last={i === lines.length - 1}
                  onMove={(by) => onLines(moved(lines, i, by))}
                  onRemove={() => onLines(lines.filter((x) => x !== l))}
                />
              ) : null}
            </div>
            {children(l, i)}
          </li>
        ))}
      </ol>
      <div className="border-t border-border/60 px-5 py-3">
        <button
          type="button"
          disabled={!onAdd}
          onClick={onAdd}
          className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
        >
          Add another item
        </button>
      </div>
    </div>
  );
}

/** What the line comes to, at the end of its boxes. */
export const LineAmount = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-1 text-right text-[13px] text-muted-foreground">
    Amount
    <span className="flex h-10 items-center justify-end text-base font-semibold text-foreground tabular-nums">
      {children}
    </span>
  </div>
);

/** What prints under the item's name, folded away with a line saying what's in there. */
export const PrintedDetails = ({
  holds,
  children,
}: {
  holds: (string | false | null | undefined | 0)[];
  children: ReactNode;
}) => (
  <details className="group rounded-xl border border-border/60 bg-[#faf8f8] text-sm">
    <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium outline-none select-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60">
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
        aria-hidden="true"
      />
      <span className="shrink-0">Printed details</span>
      <span className="ml-auto truncate font-normal text-muted-foreground">
        {holds.filter(Boolean).join(" · ") || "Nothing yet"}
      </span>
    </summary>
    <div className="grid gap-3 border-t border-border/60 p-3 sm:grid-cols-2">
      {children}
    </div>
  </details>
);

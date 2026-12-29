// src/components/admin/shared/forms/row-tools.tsx
// For lists inside a form whose rows are added, moved and removed: specifications and
// documents of a product, the jobs of a solution area, the steps of a service.
"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { lineAction } from "@/components/admin/shared/lists/list-line";
import { area, btn } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

type Keyed<T> = T & { key: number };

/** Rows with a key of their own, so moving one doesn't mix up the boxes. */
export function useRows<T extends object>(
  initial: T[],
  onChange: (rows: T[]) => void,
) {
  const [rows, setRows] = useState<Keyed<T>[]>(() =>
    initial.map((r, key) => ({ ...r, key })),
  );
  const [added, setAdded] = useState<number>();
  const list = useRef<HTMLUListElement>(null);
  // Puts the cursor in a row just added
  useEffect(() => {
    if (added !== undefined)
      list.current
        ?.querySelector<HTMLElement>(
          `[data-row="${added}"] :is(input,textarea)`,
        )
        ?.focus();
  }, [added]);
  const change = (next: Keyed<T>[]) => {
    setRows(next);
    onChange(next.map(({ key: _key, ...r }) => r as unknown as T));
  };
  return {
    rows,
    list,
    add: (...more: T[]) => {
      const first = rows.reduce((max, r) => Math.max(max, r.key), -1) + 1;
      change([...rows, ...more.map((r, i) => ({ ...r, key: first + i }))]);
      if (more.length === 1) setAdded(first);
    },
    update: (key: number, patch: Partial<T>) =>
      change(rows.map((r) => (r.key === key ? { ...r, ...patch } : r))),
    /** One row becomes several, e.g. when a list is pasted into it. */
    split: (key: number, into: T[]) => {
      const first = rows.reduce((max, r) => Math.max(max, r.key), -1) + 1;
      change(
        rows.flatMap((r) =>
          r.key === key ? into.map((x, i) => ({ ...x, key: first + i })) : [r],
        ),
      );
    },
    remove: (key: number) => change(rows.filter((r) => r.key !== key)),
    move: (i: number, by: -1 | 1) => {
      const next = [...rows];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      change(next);
    },
  };
}

/** Under the rows: the button for one more, and how many there's room for. */
export const AddRow = ({
  word,
  count,
  max,
  onAdd,
  children,
}: {
  /** "highlight" */
  word: string;
  count: number;
  max: number;
  onAdd: () => void;
  children: ReactNode;
}) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
    <button
      type="button"
      disabled={count >= max}
      onClick={onAdd}
      className={btn}
    >
      Add a {word}
    </button>
    <p className="text-xs text-muted-foreground">
      {count} of {max}. {children}
    </p>
  </div>
);

export const removeButton = cn(
  lineAction,
  "hover:bg-destructive/5 hover:text-destructive",
);

/** Grows with its text; Enter doesn't start a new line in it. */
export const growing = cn(area, "field-sizing-content min-h-10 resize-none");
export const oneLine = (text: string) => text.replace(/\s*\r?\n\s*/g, " ");

/** Up, down and remove at the end of a row; put `group` on the row. */
export function RowTools({
  name,
  first,
  last,
  onMove,
  onRemove,
  always,
}: {
  /** "specification 3" */
  name: string;
  first: boolean;
  last: boolean;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  /** Shown without the mouse on the row, for rows as tall as a card. */
  always?: boolean;
}) {
  const arrows = [
    { by: -1, Icon: ArrowUp, word: "up", end: first },
    { by: 1, Icon: ArrowDown, word: "down", end: last },
  ] as const;
  return (
    // With a mouse they appear on the row it's on, to keep long lists calm
    <span
      className={cn(
        "flex justify-end",
        !always &&
          "transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100",
      )}
    >
      {arrows.map(({ by, Icon, word, end }) => (
        <button
          key={word}
          type="button"
          disabled={end}
          onClick={() => onMove(by)}
          aria-label={`Move ${name} ${word}`}
          title={`Move ${word}`}
          className={cn(lineAction, "disabled:opacity-30")}
        >
          <Icon className="size-4" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name}`}
        title="Remove"
        className={removeButton}
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </span>
  );
}

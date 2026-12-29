// src/components/admin/website/pick-list.tsx
// Choosing things for a page in the order it shows them: the chosen ones on top, the button
// that opens the rest, and the search box over them.
"use client";

import { Loader2, Search } from "lucide-react";
import type { ReactNode } from "react";
import { RowTools } from "@/components/admin/shared/forms/row-tools";
import { btn, input } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

export function ChosenList<T>({
  items,
  keyOf,
  nameOf,
  onChange,
  children,
}: {
  items: T[];
  keyOf: (item: T) => string;
  nameOf: (item: T) => string;
  onChange: (items: T[]) => void;
  /** What a line shows, after its number. */
  children: (item: T) => ReactNode;
}) {
  if (!items.length) return null;
  return (
    <ol className="gap-x-8 sm:columns-2">
      {items.map((item, i) => (
        <li
          key={keyOf(item)}
          className="group flex min-h-12 break-inside-avoid items-center gap-3 border-b border-border/60 py-1"
        >
          <span
            aria-hidden="true"
            className="w-5 shrink-0 text-right text-[13px] text-muted-foreground tabular-nums"
          >
            {i + 1}
          </span>
          {children(item)}
          <RowTools
            name={nameOf(item)}
            first={i === 0}
            last={i === items.length - 1}
            onMove={(by) => {
              const next = [...items];
              [next[i], next[i + by]] = [next[i + by], next[i]];
              onChange(next);
            }}
            onRemove={() => onChange(items.filter((x) => x !== item))}
          />
        </li>
      ))}
    </ol>
  );
}

/** Opens and closes the list of everything there is. */
export const OpenList = ({
  open,
  onToggle,
  what,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  /** "instruments" */
  what: string;
  children: ReactNode;
}) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={btn}
    >
      {open ? "Close the list" : `Add or remove ${what}`}
    </button>
    <p className="text-xs text-muted-foreground">{children}</p>
  </div>
);

export const PickSearch = ({
  value,
  onText,
  label,
  placeholder = label,
  loading,
}: {
  value: string;
  onText: (text: string) => void;
  label: string;
  placeholder?: string;
  loading?: boolean;
}) => (
  <div className="relative border-b p-2.5">
    <Search
      className="pointer-events-none absolute top-1/2 left-5.5 size-4 -translate-y-1/2 text-muted-foreground"
      aria-hidden="true"
    />
    <input
      type="search"
      value={value}
      // Looking something up isn't a change to save
      onChange={(e) => {
        e.stopPropagation();
        onText(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
      }}
      placeholder={placeholder}
      aria-label={label}
      autoComplete="off"
      className={cn(input, "pl-9 shadow-none")}
    />
    {loading ? (
      <Loader2
        className="absolute top-1/2 right-5.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
        aria-hidden="true"
      />
    ) : null}
  </div>
);

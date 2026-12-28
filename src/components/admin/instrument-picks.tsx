// src/components/admin/instrument-picks.tsx
// The instruments an industry's page and menu lead to: categories and sub-categories, in the
// order the website shows them. Chosen ones on top, all others behind a button.
"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { pickButton, pickedButton } from "./content-form";
import { RowTools } from "./row-tools";
import { btn, input } from "./styles";

export type InstrumentGroup = {
  slug: string;
  name: string;
  children: { slug: string; name: string }[];
};

export function InstrumentPicks({
  field,
  groups,
  chosen,
  onChange,
}: {
  field: string;
  groups: InstrumentGroup[];
  /** "category" or "category/sub-category" */
  chosen: string[];
  onChange: (refs: string[]) => void;
}) {
  const [open, setOpen] = useState(!chosen.length);
  const [q, setQ] = useState("");

  const all = groups.map((g) => ({
    name: g.name,
    options: [
      { ref: g.slug, name: `All of ${g.name}`, group: "Whole category" },
      ...g.children.map((s) => ({
        ref: `${g.slug}/${s.slug}`,
        name: s.name,
        group: g.name,
      })),
    ],
  }));
  const known = new Map(
    all.flatMap((g) => g.options.map((o) => [o.ref, o] as const)),
  );
  const term = q.trim().toLowerCase();
  const found = all.flatMap((g) => {
    const options = g.name.toLowerCase().includes(term)
      ? g.options
      : g.options.filter((o) => o.name.toLowerCase().includes(term));
    return options.length ? [{ ...g, options }] : [];
  });
  const toggle = (ref: string) =>
    onChange(
      chosen.includes(ref) ? chosen.filter((r) => r !== ref) : [...chosen, ref],
    );

  return (
    <div className="space-y-4">
      {chosen.length ? (
        <ol className="gap-x-8 sm:columns-2">
          {chosen.map((ref, i) => {
            const option = known.get(ref);
            const name = option?.name ?? ref;
            return (
              <li
                key={ref}
                className="group flex min-h-12 break-inside-avoid items-center gap-3 border-b border-border/60 py-1"
              >
                <input type="hidden" name={field} value={ref} />
                <span
                  aria-hidden="true"
                  className="w-5 shrink-0 text-right text-[13px] text-muted-foreground tabular-nums"
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-snug font-medium">
                    {name}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-xs",
                      option ? "text-muted-foreground" : "text-amber-800",
                    )}
                  >
                    {option?.group ?? "No longer one of your categories"}
                  </span>
                </span>
                <RowTools
                  name={name}
                  first={i === 0}
                  last={i === chosen.length - 1}
                  onMove={(by) => {
                    const next = [...chosen];
                    [next[i], next[i + by]] = [next[i + by], next[i]];
                    onChange(next);
                  }}
                  onRemove={() => toggle(ref)}
                />
              </li>
            );
          })}
        </ol>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={btn}
        >
          {open ? "Close the list" : "Add or remove instruments"}
        </button>
        <p className="text-xs text-muted-foreground">
          {chosen.length} chosen. New ones go to the end.
        </p>
      </div>

      {open ? (
        <div className="rounded-xl border">
          <div className="relative border-b p-2.5">
            <Search
              className="pointer-events-none absolute top-1/2 left-5.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              // Looking something up isn't a change to save
              onChange={(e) => {
                e.stopPropagation();
                setQ(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder="Search instruments"
              aria-label="Search instruments"
              autoComplete="off"
              className={cn(input, "pl-9 shadow-none")}
            />
          </div>
          <div className="max-h-96 space-y-4 overflow-y-auto overscroll-contain p-4">
            {found.map((g) => (
              <fieldset key={g.name}>
                <legend className="mb-2 text-[13px] font-semibold">
                  {g.name}
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {g.options.map((o) => {
                    const on = chosen.includes(o.ref);
                    return (
                      <button
                        key={o.ref}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(o.ref)}
                        className={cn(
                          pickButton,
                          "outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                          on && pickedButton,
                        )}
                      >
                        {o.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            {found.length ? null : (
              <p className="text-sm text-muted-foreground">
                No instruments match “{q.trim()}”.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

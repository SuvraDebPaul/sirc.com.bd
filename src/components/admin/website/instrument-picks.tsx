// src/components/admin/website/instrument-picks.tsx
// The instruments an industry's page and menu lead to: categories and sub-categories, in the
// order the website shows them. Chosen ones on top, all others behind a button.
"use client";

import { useState } from "react";
import {
  ChosenList,
  OpenList,
  PickSearch,
} from "@/components/admin/website/pick-list";
import { cn } from "@/lib/utils";
import { pickButton, pickedButton } from "./content-form";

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
      <ChosenList
        items={chosen}
        keyOf={(ref) => ref}
        nameOf={(ref) => known.get(ref)?.name ?? ref}
        onChange={onChange}
      >
        {(ref) => {
          const option = known.get(ref);
          return (
            <span className="min-w-0 flex-1">
              <input type="hidden" name={field} value={ref} />
              <span className="block text-sm leading-snug font-medium">
                {option?.name ?? ref}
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
          );
        }}
      </ChosenList>

      <OpenList open={open} onToggle={() => setOpen(!open)} what="instruments">
        {chosen.length} chosen. New ones go to the end.
      </OpenList>

      {open ? (
        <div className="rounded-xl border">
          <PickSearch value={q} onText={setQ} label="Search instruments" />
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

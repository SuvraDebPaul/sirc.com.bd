// src/components/admin/highlight-rows.tsx
// The highlights of a slide: a name, a value and an icon each.
"use client";

import type { HeroHighlight } from "@/lib/catalog/hero";
import { cn } from "@/lib/utils";
import { RowTools, useRows } from "./row-tools";
import { SpecIconPicker } from "./spec-icon-picker";
import { btn, input } from "./styles";

const blank: HeroHighlight = { label: "", value: "" };

export function HighlightRows({
  initial,
  max,
  onChange,
}: {
  initial: HeroHighlight[];
  max: number;
  onChange: (rows: HeroHighlight[]) => void;
}) {
  const { rows, list, add, update, remove, move } = useRows(initial, onChange);
  const room = max - rows.length;
  const boxes = [
    { k: "label", word: "name", example: "Name, e.g. Safety rating" },
    { k: "value", word: "value", example: "Value, e.g. CAT IV 600 V" },
  ] as const;
  return (
    <div className="space-y-4">
      {rows.length ? (
        <ul ref={list} className="space-y-2">
          {rows.map((r, i) => (
            <li
              key={r.key}
              data-row={r.key}
              className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 max-sm:border-b max-sm:border-border/60 max-sm:pb-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              <SpecIconPicker
                label={r.label}
                value={r.icon}
                name={`highlight ${i + 1}`}
                onChange={(icon) => update(r.key, { icon })}
              />
              {boxes.map(({ k, word, example }) => (
                <input
                  key={k}
                  aria-label={`Highlight ${i + 1} ${word}`}
                  placeholder={example}
                  value={r[k]}
                  maxLength={40}
                  autoComplete="off"
                  onChange={(e) => update(r.key, { [k]: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    if (i === rows.length - 1 && r.label.trim() && room > 0)
                      add(blank);
                  }}
                  className={cn(input, k === "value" && "max-sm:col-start-2")}
                />
              ))}
              <div className="max-sm:col-start-2">
                <RowTools
                  name={`highlight ${i + 1}`}
                  first={i === 0}
                  last={i === rows.length - 1}
                  onMove={(by) => move(i, by)}
                  onRemove={() => remove(r.key)}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={room <= 0}
          onClick={() => add(blank)}
          className={btn}
        >
          Add a highlight
        </button>
        <p className="text-xs text-muted-foreground">
          {rows.length} of {max}. The icon goes by the name, unless you choose
          one.
        </p>
      </div>
    </div>
  );
}

// src/components/admin/content-fields.tsx
// Form fields for back-office content: a repeatable title + text list (steps, questions,
// cards) and a list of checkboxes (categories, solution areas, services).
"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { Pair } from "@/lib/content/pairs";
import { cn } from "@/lib/utils";
import { btn, input } from "./taxonomy-forms";

type Row = Pair & { key: number };

/** Entries posted as JSON in the hidden field `name`. */
export function PairsField({
  name,
  legend,
  initial,
  titleLabel,
  bodyLabel,
  addLabel,
  hint,
  error,
  max = 20,
  onChange,
}: {
  name: string;
  legend: string;
  initial: Pair[];
  titleLabel: string;
  bodyLabel: string;
  addLabel: string;
  hint?: string;
  error?: string;
  max?: number;
  onChange?: () => void;
}) {
  const uid = useId();
  const next = useRef(initial.length);
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((p, key) => ({ ...p, key })),
  );
  const update = (fn: (rows: Row[]) => Row[]) => {
    setRows(fn);
    onChange?.();
  };
  const move = (i: number, by: -1 | 1) =>
    update((rs) => {
      const copy = [...rs];
      [copy[i], copy[i + by]] = [copy[i + by], copy[i]];
      return copy;
    });

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <input
        type="hidden"
        name={name}
        value={JSON.stringify(rows.map(({ title, body }) => ({ title, body })))}
      />
      {rows.length ? (
        <ol className="space-y-2">
          {rows.map((r, i) => (
            <li
              key={r.key}
              className="grid gap-2 rounded-xl border bg-muted/20 p-3 sm:grid-cols-[1.75rem_minmax(0,1fr)_auto]"
            >
              <span className="hidden size-7 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary sm:grid">
                {i + 1}
              </span>
              <span className="space-y-2">
                <input
                  aria-label={`${titleLabel} ${i + 1}`}
                  placeholder={titleLabel}
                  value={r.title}
                  maxLength={160}
                  onChange={(e) =>
                    update((rs) =>
                      rs.map((x) =>
                        x.key === r.key ? { ...x, title: e.target.value } : x,
                      ),
                    )
                  }
                  className={cn(input, "font-medium")}
                />
                <textarea
                  aria-label={`${bodyLabel} ${i + 1}`}
                  placeholder={bodyLabel}
                  value={r.body}
                  maxLength={1200}
                  rows={2}
                  onChange={(e) =>
                    update((rs) =>
                      rs.map((x) =>
                        x.key === r.key ? { ...x, body: e.target.value } : x,
                      ),
                    )
                  }
                  className={cn(input, "h-auto resize-y py-2 leading-relaxed")}
                />
              </span>
              <span className="flex gap-1 sm:flex-col">
                <button
                  type="button"
                  aria-label={`Move ${i + 1} up`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className={iconBtn}
                >
                  <ArrowUp className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${i + 1} down`}
                  disabled={i === rows.length - 1}
                  onClick={() => move(i, 1)}
                  className={iconBtn}
                >
                  <ArrowDown className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${i + 1}`}
                  onClick={() =>
                    update((rs) => rs.filter((x) => x.key !== r.key))
                  }
                  className={cn(iconBtn, "hover:text-destructive")}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      <button
        type="button"
        id={`${uid}-add`}
        disabled={rows.length >= max}
        onClick={() =>
          update((rs) => [...rs, { title: "", body: "", key: next.current++ }])
        }
        className={cn(btn, "h-9")}
      >
        <Plus className="size-4" aria-hidden="true" />
        {addLabel}
      </button>
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </fieldset>
  );
}

const iconBtn =
  "grid size-7 place-items-center rounded-md border bg-background text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30";

export type CheckboxOption = {
  value: string;
  label: string;
  /** Shown indented under the option above (sub-categories). */
  indent?: boolean;
};

/** Ticked values are posted as repeated `name` fields. */
export function CheckboxList({
  name,
  legend,
  options,
  initial,
  hint,
  tall,
}: {
  name: string;
  legend: string;
  options: CheckboxOption[];
  initial: string[];
  hint?: string;
  /** Room for long lists (categories with sub-categories). */
  tall?: boolean;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div
        className={cn(
          "space-y-0.5 overflow-y-auto rounded-lg border p-2",
          tall ? "max-h-80" : "max-h-48",
        )}
      >
        {options.length ? (
          options.map((o) => (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-muted",
                o.indent ? "ml-5 text-muted-foreground" : "font-medium",
              )}
            >
              <input
                type="checkbox"
                name={name}
                value={o.value}
                defaultChecked={initial.includes(o.value)}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              {o.label}
            </label>
          ))
        ) : (
          <p className="px-1.5 py-1 text-sm text-muted-foreground">
            Nothing to choose yet.
          </p>
        )}
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </fieldset>
  );
}

// src/components/admin/catalogue/product-rows.tsx
// The product form's two lists: specifications (typed one by one or pasted as a list) and
// documents. Each keeps its own rows and passes every change on to the form.
"use client";

import { X } from "lucide-react";
import { useId, useState } from "react";
import {
  growing,
  oneLine,
  RowTools,
  removeButton,
  useRows,
} from "@/components/admin/shared/forms/row-tools";
import { area, btn, input, primary } from "@/components/admin/shared/styles";
import { LIMITS, parseSpecs } from "@/lib/catalog/form";
import type { ProductDocument, SpecRow } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

/** For a box that has just been opened. */
const focusNow = (el: HTMLElement | null) => el?.focus();

/** Longer lists start folded up. */
const FOLD = 12;

export function SpecsEditor({
  initial,
  error,
  onChange,
}: {
  initial: SpecRow[];
  error?: string;
  onChange: (rows: SpecRow[]) => void;
}) {
  const uid = useId();
  const { rows, list, add, update, remove, move } = useRows(initial, onChange);
  const [folded, setFolded] = useState(initial.length > FOLD + 3);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const found = parseSpecs(pasted);
  const shown = folded ? rows.slice(0, FOLD) : rows;
  const room = LIMITS.specs - rows.length;

  const addRow = () => {
    setFolded(false);
    add({ label: "", value: "" });
  };

  return (
    <div className="space-y-4">
      {rows.length ? (
        <ul ref={list} className="space-y-2">
          {shown.map((r, i) => {
            const alone = Boolean(r.label.trim()) && !r.value.trim();
            return (
              <li
                key={r.key}
                data-row={r.key}
                className="group grid gap-2 max-sm:border-b max-sm:border-border/60 max-sm:pb-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] sm:items-start"
              >
                {(["label", "value"] as const).map((k) => (
                  <textarea
                    key={k}
                    rows={1}
                    aria-label={`Specification ${i + 1} ${k === "label" ? "name" : "value"}`}
                    placeholder={
                      k === "label" ? "Name" : alone ? "Heading" : "Value"
                    }
                    value={r[k]}
                    maxLength={
                      k === "label" ? LIMITS.specName : LIMITS.specValue
                    }
                    onChange={(e) =>
                      update(r.key, { [k]: oneLine(e.target.value) })
                    }
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      if (i === rows.length - 1 && r.label.trim() && room > 0)
                        addRow();
                    }}
                    className={cn(
                      growing,
                      k === "label" && alone && "font-semibold",
                    )}
                  />
                ))}
                <RowTools
                  name={`specification ${i + 1}`}
                  first={i === 0}
                  last={i === rows.length - 1}
                  onMove={(by) => move(i, by)}
                  onRemove={() => remove(r.key)}
                />
              </li>
            );
          })}
        </ul>
      ) : pasting ? null : (
        <p className="text-sm text-muted-foreground">
          None yet. Copy them from the datasheet with “Paste a list”, or add
          them one by one.
        </p>
      )}

      {folded ? (
        <button
          type="button"
          onClick={() => setFolded(false)}
          className={cn(btn, "h-10 w-full")}
        >
          Show all {rows.length} specifications
        </button>
      ) : null}

      {pasting ? (
        <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
          <label htmlFor={`${uid}-paste`} className="block text-sm font-medium">
            Paste the list, one specification per line
          </label>
          <textarea
            ref={focusNow}
            id={`${uid}-paste`}
            rows={7}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={
              "Voltage range: 0.1 mV to 600 V\nAccuracy: ±0.5 %\nWeight: 550 g"
            }
            className={area}
          />
          <p className="text-xs text-muted-foreground">
            Two columns copied from Excel or a website work too. A line with
            only a name becomes a heading.
          </p>
          {found.length > room ? (
            <p role="alert" className="text-sm text-destructive">
              {room > 0
                ? `Only ${room} more fit: a product can have up to ${LIMITS.specs}.`
                : `A product can have up to ${LIMITS.specs} specifications.`}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!found.length || found.length > room}
              onClick={() => {
                setFolded(false);
                add(...found);
                setPasted("");
                setPasting(false);
              }}
              className={cn(primary, "h-9 px-4")}
            >
              {found.length > 1
                ? `Add ${found.length} specifications`
                : "Add to the list"}
            </button>
            <button
              type="button"
              onClick={() => setPasting(false)}
              className={btn}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={room <= 0}
            onClick={addRow}
            className={btn}
          >
            Add specification
          </button>
          <button
            type="button"
            disabled={room <= 0}
            onClick={() => setPasting(true)}
            className={btn}
          >
            Paste a list
          </button>
        </div>
      )}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          A name without a value prints as a heading. For a table, put | between
          the columns.
        </p>
      )}
    </div>
  );
}

export function DocumentsEditor({
  initial,
  error,
  onChange,
}: {
  initial: ProductDocument[];
  error?: string;
  onChange: (rows: ProductDocument[]) => void;
}) {
  const { rows, list, add, update, remove } = useRows(initial, onChange);
  return (
    <div className="space-y-4">
      {rows.length ? (
        <ul ref={list} className="space-y-2">
          {rows.map((r, i) => (
            <li
              key={r.key}
              data-row={r.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 max-sm:border-b max-sm:border-border/60 max-sm:pb-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]"
            >
              <input
                aria-label={`Document ${i + 1} title`}
                placeholder="Title, e.g. User manual"
                value={r.title}
                maxLength={160}
                autoComplete="off"
                onChange={(e) => update(r.key, { title: e.target.value })}
                className={input}
              />
              <input
                aria-label={`Document ${i + 1} link`}
                placeholder="https://"
                type="url"
                value={r.url}
                maxLength={1000}
                autoComplete="off"
                onChange={(e) => update(r.key, { url: e.target.value })}
                className={cn(input, "max-sm:col-span-2")}
              />
              <button
                type="button"
                onClick={() => remove(r.key)}
                aria-label={`Remove document ${i + 1}`}
                title="Remove"
                className={cn(
                  removeButton,
                  "max-sm:col-start-2 max-sm:row-start-1",
                )}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button
        type="button"
        disabled={rows.length >= LIMITS.documents}
        onClick={() => add({ title: "", url: "" })}
        className={btn}
      >
        Add document
      </button>
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Leave the link empty to list a document customers can ask you for.
        </p>
      )}
    </div>
  );
}

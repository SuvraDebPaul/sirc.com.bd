// src/components/admin/settings/terms-editor.tsx
// Settings: the payment terms to pick from, each with its text and when it's due.
"use client";

import { useRef, useState } from "react";
import { ErrorText } from "@/components/admin/shared/forms/fields";
import { btn, input } from "@/components/admin/shared/styles";
import type { PaymentTerm } from "@/lib/invoices/terms";

type Row = {
  key: number;
  label: string;
  /** "days", or -1 / -2 for the end of this / next month. */
  when: "days" | "-1" | "-2";
  days: string;
};

const toRow = (t: PaymentTerm, key: number): Row => ({
  key,
  label: t.label,
  when: t.days === -1 ? "-1" : t.days === -2 ? "-2" : "days",
  days: t.days >= 0 ? String(t.days) : "",
});

/** No number yet is null, which the save action asks for. */
const daysOf = (r: Row) =>
  r.when !== "days" ? Number(r.when) : r.days ? Number(r.days) : null;

export function TermsEditor({
  name,
  initial,
  error,
  onChange,
}: {
  name: string;
  initial: PaymentTerm[];
  error?: string;
  /** The rows that are filled in so far. */
  onChange: (terms: PaymentTerm[]) => void;
}) {
  const next = useRef(initial.length);
  const [rows, setRows] = useState(() => initial.map(toRow));
  const update = (list: Row[]) => {
    setRows(list);
    const seen = new Set<number>();
    onChange(
      list.flatMap((r) => {
        const days = daysOf(r);
        if (days === null || !r.label.trim() || seen.has(days)) return [];
        seen.add(days);
        return [{ days, label: r.label }];
      }),
    );
  };
  const set = (key: number, patch: Partial<Row>) =>
    update(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="@container" data-invalid={error ? true : undefined}>
      <input
        type="hidden"
        name={name}
        value={JSON.stringify(
          rows.map((r) => ({ days: daysOf(r), label: r.label })),
        )}
      />
      <ul className="space-y-4 @md:space-y-2">
        {rows.map((r, i) => (
          <li
            key={r.key}
            className="grid grid-cols-[minmax(0,1fr)_4rem_auto] items-center gap-2 @md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4rem_auto]"
          >
            <input
              aria-label={`Text of choice ${i + 1}`}
              value={r.label}
              maxLength={40}
              placeholder="e.g. 10 days credit"
              onChange={(e) => set(r.key, { label: e.target.value })}
              className={`${input} @max-md:col-span-3`}
            />
            <select
              aria-label={`When choice ${i + 1} is due`}
              value={r.when}
              onChange={(e) =>
                set(r.key, { when: e.target.value as Row["when"] })
              }
              className={input}
            >
              <option value="days">Days to pay</option>
              <option value="-1">End of the month</option>
              <option value="-2">End of next month</option>
            </select>
            {r.when === "days" ? (
              <input
                aria-label={`Days of choice ${i + 1}`}
                inputMode="numeric"
                value={r.days}
                maxLength={3}
                placeholder="Days"
                onChange={(e) =>
                  set(r.key, { days: e.target.value.replace(/\D/g, "") })
                }
                className={input}
              />
            ) : (
              <span />
            )}
            <button
              type="button"
              aria-label={`Remove ${r.label || `choice ${i + 1}`}`}
              disabled={rows.length === 1}
              onClick={() => update(rows.filter((x) => x.key !== r.key))}
              className="w-fit rounded-lg px-2 py-1.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <ErrorText className="mt-3">{error}</ErrorText>
      <button
        type="button"
        disabled={rows.length >= 20}
        onClick={() =>
          update([
            ...rows,
            { key: next.current++, label: "", when: "days", days: "" },
          ])
        }
        className={`${btn} mt-4`}
      >
        Add a choice
      </button>
    </div>
  );
}

// src/components/admin/shared/forms/term-select.tsx
// Payment terms: the ones from Settings to pick from, or any number of days.
"use client";

import { useState } from "react";
import { input } from "@/components/admin/shared/styles";
import { type PaymentTerm, paymentTermName } from "@/lib/invoices/terms";

export function TermSelect({
  id,
  name,
  terms,
  value,
  onChange,
  invalid,
}: {
  id: string;
  /** Sent with the form under this name. */
  name?: string;
  /** The list from Settings. */
  terms: PaymentTerm[];
  /** Days to pay, or -1 / -2 for the end of this / next month. */
  value: number;
  onChange: (days: number) => void;
  invalid?: boolean;
}) {
  const [other, setOther] = useState(false);
  // Taken off the list since, e.g. "end of the month", which is no number of days
  const gone = value < 0 && !terms.some((t) => t.days === value);
  const own = other || (!gone && !terms.some((t) => t.days === value));
  return (
    <>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <select
        id={id}
        value={own ? "other" : String(value)}
        onChange={(e) => {
          setOther(e.target.value === "other");
          if (e.target.value !== "other") onChange(Number(e.target.value));
        }}
        aria-invalid={invalid}
        className={input}
      >
        {terms.map((t) => (
          <option key={t.days} value={t.days}>
            {t.label}
          </option>
        ))}
        {gone ? (
          <option value={value}>{paymentTermName(value, terms)}</option>
        ) : null}
        <option value="other">Other number of days…</option>
      </select>
      {own ? (
        <div className="mt-2 flex items-center gap-2 text-sm">
          <input
            aria-label="Days to pay"
            inputMode="numeric"
            value={value > 0 ? value : ""}
            onChange={(e) =>
              onChange(
                Math.min(365, Number(e.target.value.replace(/\D/g, "")) || 0),
              )
            }
            placeholder="10"
            className={`${input} max-w-24`}
          />
          <span className="text-muted-foreground">
            {value > 0 ? `days, printed as “Net ${value}”` : "days to pay"}
          </span>
        </div>
      ) : null}
    </>
  );
}

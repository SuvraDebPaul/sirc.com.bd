// src/components/admin/shared/forms/apply-section.tsx
// Splitting a payment over what it pays: a customer's unpaid invoices, or our unpaid purchases
// from a supplier. One row each, with "Pay all" and an amount.
"use client";

import type { ReactNode } from "react";
import { round2 } from "@/lib/purchases/money";
import { cn } from "@/lib/utils";
import { LoadingLine } from "../busy-icon";
import { btn } from "../styles";
import { AmountInput } from "./amount-input";
import { ErrorText } from "./fields";
import { FormSection } from "./form-section";

export type ApplyRow = {
  id: string;
  number: string;
  href: string;
  total: number;
  /** Still to be paid. */
  balance: number;
  applied: number;
  /** "Due 12 Jan 2027" */
  when: ReactNode;
  late: boolean;
  /** Behind the date, e.g. the PO number. */
  note?: string;
};

export function ApplySection({
  title,
  description,
  loading,
  rows,
  amount,
  money,
  decimals = 2,
  empty,
  error,
  onApply,
  children,
}: {
  title: string;
  description: string;
  /** What is being loaded, e.g. "invoices"; empty when it's there. */
  loading?: string | false;
  rows: ApplyRow[];
  /** The payment. */
  amount: number;
  money: (n: number) => string;
  decimals?: number;
  /** Instead of the rows, when there are none. */
  empty: string;
  error?: string;
  /** The new amounts, by row id. */
  onApply: (amounts: Map<string, number>) => void;
  children?: ReactNode;
}) {
  const oldestFirst = () => {
    let left = amount;
    onApply(
      new Map(
        rows.map((r) => {
          const applied = Math.min(left, r.balance);
          left = round2(left - applied);
          return [r.id, applied];
        }),
      ),
    );
  };
  const setOne = (r: ApplyRow, n: number) =>
    onApply(new Map([[r.id, Math.min(Math.max(0, n), r.balance)]]));

  return (
    <FormSection
      title={title}
      description={description}
      actions={
        rows.length && !loading ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={oldestFirst}
              disabled={!amount}
              className={btn}
            >
              Apply oldest first
            </button>
            {rows.some((r) => r.applied) ? (
              <button
                type="button"
                onClick={() => onApply(new Map(rows.map((r) => [r.id, 0])))}
                className={btn}
              >
                Clear
              </button>
            ) : null}
          </div>
        ) : null
      }
    >
      {loading ? (
        <LoadingLine>Loading {loading}…</LoadingLine>
      ) : rows.length ? (
        <ul className="-mx-3 -my-2">
          {rows.map((r) => {
            const full = r.applied === r.balance;
            return (
              <li
                key={r.id}
                className={cn(
                  "flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl px-3 py-3 transition-colors",
                  r.applied ? "bg-primary/[0.04]" : "hover:bg-[#f9f7f7]",
                )}
              >
                <div className="min-w-0 flex-1 basis-52">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm font-semibold tabular-nums">
                    <a
                      href={r.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-primary hover:underline"
                    >
                      {r.number}
                    </a>
                    <span>{money(r.balance)}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap justify-between gap-x-4 text-[13px] text-muted-foreground tabular-nums">
                    <span>
                      <span
                        className={cn(r.late && "font-medium text-red-700")}
                      >
                        {r.when}
                      </span>
                      {r.note ? ` · ${r.note}` : ""}
                    </span>
                    <span>
                      {r.balance === r.total
                        ? "Nothing paid yet"
                        : `left of ${money(r.total)}`}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 max-sm:w-full">
                  <button
                    type="button"
                    onClick={() => setOne(r, full ? 0 : r.balance)}
                    aria-pressed={full}
                    className={cn(
                      btn,
                      "h-10 w-24",
                      full &&
                        "border-primary/40 bg-primary/[0.09] text-primary hover:bg-primary/[0.09]",
                    )}
                  >
                    {full ? "All of it" : "Pay all"}
                  </button>
                  <AmountInput
                    aria-label={`Payment for ${r.number}`}
                    decimals={decimals}
                    value={r.applied}
                    onChange={(n) => setOne(r, n)}
                    className="sm:w-36 max-sm:flex-1"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{empty}</p>
      )}
      {children}
      <ErrorText className="mt-3">{error}</ErrorText>
    </FormSection>
  );
}

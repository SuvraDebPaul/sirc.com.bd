// src/lib/invoices/terms.ts
// Due dates from payment terms. Days to pay, or -1 / -2 for the end of this / next month.
// Safe to import from server and client code.
import { addDays, dayDate } from "@/lib/dates";

/** "2026-12-10" with Net 15 → "2026-12-25"; end of month → "2026-12-31". */
export function dueDateFor(invoiceDate: string, termDays: number) {
  if (termDays >= 0) return addDays(invoiceDate, termDays);
  const d = dayDate(invoiceDate);
  // Day 0 of a month is the last day of the month before
  const monthsAhead = termDays === -1 ? 1 : 2;
  const end = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + monthsAhead, 0),
  );
  return end.toISOString().slice(0, 10);
}

/** Whole days from one "YYYY-MM-DD" to another. */
export const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );

/** Still owed on an invoice: after its credit notes and payments. */
export const invoiceDue = (i: {
  status: string;
  total: number;
  credited: number;
  amountPaid: number;
}) =>
  i.status === "VOID" ? 0 : Math.max(0, i.total - i.credited - i.amountPaid);

/** Payment terms to pick from: days to pay, or -1 / -2 for the end of this / next month. */
export type PaymentTerm = { days: number; label: string };

/** Used until the list in Settings is changed. */
export const defaultPaymentTerms: PaymentTerm[] = [
  { days: 0, label: "Due on receipt" },
  { days: 7, label: "Net 7" },
  { days: 15, label: "Net 15" },
  { days: 30, label: "Net 30" },
  { days: 45, label: "Net 45" },
  { days: 60, label: "Net 60" },
  { days: 90, label: "Net 90" },
  { days: -1, label: "Due end of the month" },
  { days: -2, label: "Due end of next month" },
];

/** As it prints: from the list in Settings, or "Net 10" for other numbers of days. */
export const paymentTermName = (days: number, terms: PaymentTerm[]) =>
  [...terms, ...defaultPaymentTerms].find((t) => t.days === days)?.label ??
  `Net ${days}`;

// src/lib/admin/purchases/purchase-state.ts
// How a purchase or a supplier reads at a glance: a few words and a colour, and the steps
// from order to payment. Pure rules, no database access. Days are "YYYY-MM-DD".

import type { PurchaseStatus } from "@db/enums";
import type { toneClass } from "@/lib/admin/shared/labels";
import { formatDay } from "@/lib/dates";
import { daysBetween } from "@/lib/invoices/terms";
import { formatMoney } from "@/lib/purchases/money";
import { dueReason, plural } from "@/lib/todo/todo";

type State = { label: string; tone: keyof typeof toneClass };

type PurchaseFacts = {
  status: PurchaseStatus;
  billNumber: string | null;
  expected: string | null;
  due: string | null;
  total: number;
  credited: number;
  /** Still to pay, and whether that counts yet (goods or bill here). */
  balance: number;
  payable: boolean;
};

/** What's most pressing about it: money late, goods late, else how far it is. */
export function purchaseState(p: PurchaseFacts, today: string): State {
  if (p.status === "CANCELLED") return { label: "Cancelled", tone: "gray" };
  if (p.status === "DRAFT") return { label: "Draft", tone: "amber" };
  const toPay = p.payable && p.balance > 0;
  const due = toPay && p.due ? dueReason(p.due, today) : null;
  if (due) return { label: due.text, tone: due.tone };
  if (p.status === "ORDERED") {
    const late = p.expected ? daysBetween(p.expected, today) : 0;
    return late > 0
      ? { label: `Goods ${plural(late, "day")} late`, tone: "red" }
      : { label: "Ordered", tone: "blue" };
  }
  if (toPay)
    return p.billNumber
      ? { label: "To pay", tone: "blue" }
      : { label: "Received, no bill yet", tone: "amber" };
  if (!p.total) return { label: "Received", tone: "green" };
  return p.credited >= p.total
    ? { label: "Credited", tone: "gray" }
    : { label: "Received and paid", tone: "green" };
}

export function supplierState(s: {
  isActive: boolean;
  balances: { owed: number; advance: number }[];
  /** Bills past their pay-by date. */
  late: number;
  /** Purchases from them. */
  orders: number;
}): State {
  if (s.late)
    return { label: `${plural(s.late, "bill")} overdue`, tone: "red" };
  if (s.balances.some((b) => b.owed > 0))
    return { label: "To pay", tone: "blue" };
  if (s.balances.some((b) => b.advance > 0))
    return { label: "Advance with them", tone: "amber" };
  if (!s.isActive) return { label: "Switched off", tone: "gray" };
  return s.orders
    ? { label: "Nothing to pay", tone: "green" }
    : { label: "Nothing bought yet", tone: "gray" };
}

/** What became of a payment to a supplier: still an advance, on purchases, or paid back. */
export function supplierPaymentState(p: {
  currency: string;
  /** Not on a purchase and not paid back. */
  unused: number;
  allocations: unknown[];
  refunds: unknown[];
}): State {
  if (p.unused > 0)
    return {
      label: `${formatMoney(p.unused, p.currency)} advance`,
      tone: "amber",
    };
  if (!p.refunds.length) return { label: "On purchases", tone: "green" };
  return {
    label: p.allocations.length ? "Used and refunded" : "Refunded",
    tone: "gray",
  };
}

/** Ordered, goods in, their bill, paid. The first one still open is the current one. */
export function purchaseSteps(
  p: PurchaseFacts & {
    currency: string;
    amountPaid: number;
    ordered: string;
    received: string | null;
  },
  today: string,
) {
  const money = (n: number) => formatMoney(n, p.currency);
  const late = p.expected ? daysBetween(p.expected, today) : 0;
  const steps = [
    {
      key: "order",
      title: "Ordered",
      done: p.status !== "DRAFT",
      summary:
        p.status === "DRAFT"
          ? "Still a draft: send them the PDF"
          : formatDay(p.ordered),
    },
    {
      key: "goods",
      title: "Goods received",
      done: p.status === "RECEIVED",
      summary:
        p.status === "RECEIVED"
          ? p.received
            ? formatDay(p.received)
            : "Everything is here"
          : p.expected
            ? `Expected ${formatDay(p.expected)}${late > 0 ? `, ${plural(late, "day")} late` : ""}`
            : "No date given",
    },
    {
      key: "bill",
      title: "Their bill",
      done: Boolean(p.billNumber),
      summary: p.billNumber
        ? p.due
          ? `${p.billNumber}, pay by ${formatDay(p.due)}`
          : p.billNumber
        : "Not here yet",
    },
    {
      key: "payment",
      title: "Paid",
      done: p.total > 0 && p.balance <= 0,
      summary:
        p.total > 0 && p.balance <= 0
          ? p.credited >= p.total
            ? "Credited in full"
            : "Paid in full"
          : p.amountPaid
            ? `${money(p.amountPaid)} paid, ${money(p.balance)} left`
            : "Nothing paid yet",
    },
  ];
  const now = steps.findIndex((s) => !s.done);
  return steps.map(({ done, ...s }, i) => ({
    ...s,
    state: done
      ? ("done" as const)
      : i === now
        ? ("active" as const)
        : ("todo" as const),
    docs: [],
  }));
}

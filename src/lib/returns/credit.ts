// src/lib/returns/credit.ts
// Credit note maths, shared by the form (live figures) and the server (what's saved).
// Amounts are in the invoice's or purchase's currency; whole taka for taka documents.
import type { CreditGoods, PartyKind } from "../../../generated/prisma/enums";
import { round2, TAKA } from "../purchases/money";

export const creditReasons = [
  "Goods returned",
  "Goods damaged or faulty",
  "Wrong item supplied",
  "Not delivered",
  "Price corrected",
  "Order cancelled",
] as const;

/** One line of the invoice or purchase, with what earlier credit notes left of it. */
export type CreditLine = {
  id: string;
  productId: string | null;
  name: string;
  unit: string | null;
  quantity: number;
  unitsLeft: number;
  /** Without VAT and AIT, after its share of the discount. */
  amount: number;
  amountLeft: number;
  taxable: boolean;
  /** Its product follows serial numbers. */
  serials: boolean;
  /** Serial numbers that can come back or be sent back. */
  pick: string[];
  /** Units on challans that have left; null when there's no sales order to look at. */
  delivered: number | null;
  /** The likely answer to "what happened to the goods?". */
  goods: CreditGoods;
};

export type CreditSource = {
  kind: PartyKind;
  /** The invoice or purchase. */
  id: string;
  number: string;
  /** "YYYY-MM-DD": a credit note can't be older. */
  day: string;
  party: { id: string; name: string };
  currency: string;
  vatPercent: number;
  aitPercent: number;
  total: number;
  paid: number;
  /** What's not credited yet. */
  left: { net: number; vat: number; ait: number };
  /** Delivery, freight and other charges not credited yet. */
  extraLeft: number;
  /** Taken off the document's total by a negative adjustment, not credited yet. */
  loweredLeft: number;
  lines: CreditLine[];
};

export type CreditPick = { id: string; quantity: number; amount: number };

export const rounder = (currency: string) =>
  currency === TAKA ? Math.round : round2;

/** What a line's credit comes to for this many units: all that's left for the last of them. */
export const amountFor = (l: CreditLine, units: number, currency: string) =>
  units >= l.unitsLeft
    ? l.amountLeft
    : Math.min(
        l.amountLeft,
        rounder(currency)((l.amount * units) / Math.max(1, l.quantity)),
      );

/** Shares a total over amounts; the parts add up to it exactly. */
export function shareOut(amounts: number[], total: number, currency: string) {
  const round = rounder(currency);
  const all = amounts.reduce((n, a) => n + a, 0);
  let sum = 0;
  let given = 0;
  return amounts.map((a) => {
    sum += a;
    const upTo = all ? round((total * sum) / all) : 0;
    const part = round(upTo - given);
    given = upTo;
    return part;
  });
}

export function creditTotals(
  source: Pick<
    CreditSource,
    "currency" | "vatPercent" | "aitPercent" | "left" | "loweredLeft"
  > & { lines: Pick<CreditLine, "id" | "taxable">[] },
  picks: CreditPick[],
  extra: number,
) {
  const round = rounder(source.currency);
  const { left } = source;
  const sum = round(picks.reduce((n, p) => n + p.amount, 0) + extra);
  // Crediting (nearly) everything: the invoice's own rounding off comes back too
  const over = round(sum - left.net);
  const adjustment =
    over > 0 && over <= source.loweredLeft + 0.001 ? round(-over) : 0;
  const net = round(sum + adjustment);
  const taxed = new Set(source.lines.flatMap((l) => (l.taxable ? [l.id] : [])));
  const base = picks.reduce((n, p) => n + (taxed.has(p.id) ? p.amount : 0), 0);
  const all = Math.abs(net - left.net) < 0.005;
  const tax = (percent: number, most: number) =>
    all ? most : Math.min(most, round((base * percent) / 100));
  const vat = tax(source.vatPercent, left.vat);
  const ait = tax(source.aitPercent, left.ait);
  return {
    net,
    adjustment,
    vat,
    ait,
    total: round(net + vat + ait),
    /** More than is left to credit. */
    tooMuch: net > left.net + 0.005,
    all,
  };
}

/**
 * How much of what's been paid comes off the document once `credited` is taken off its total;
 * the money becomes an advance again.
 */
export const freedBy = (d: { total: number; credited: number; paid: number }) =>
  Math.max(0, round2(d.paid - Math.max(0, d.total - d.credited)));

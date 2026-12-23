// src/lib/purchases/money.ts
// Purchase money maths, shared by the editor (live totals), the server (the saved figures),
// the PDF and the profit panel. Supplier prices have two decimals and can be in a foreign
// currency; costs are whole taka. Safe for client code.
import { formatPrice } from "@/lib/catalog/format";

/** Currencies offered on suppliers and purchases. */
export const currencies = [
  ["BDT", "Bangladeshi taka"],
  ["USD", "US dollar"],
  ["CNY", "Chinese yuan"],
  ["EUR", "Euro"],
  ["GBP", "British pound"],
  ["INR", "Indian rupee"],
  ["JPY", "Japanese yen"],
  ["SGD", "Singapore dollar"],
  ["AED", "UAE dirham"],
] as const;

export const currencyCodes = currencies.map(([c]) => c) as string[];
export const TAKA = "BDT";

/** Two decimals, without 1.005-style float slips. */
export const round2 = (n: number) =>
  (Math.sign(n) * Math.round((Math.abs(n) + 1e-9) * 100)) / 100;

const two = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const takaPaisa = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "USD 1,250.00"; taka as "৳1,25,000", with paisa only when there are any. */
export const formatMoney = (n: number, currency: string) => {
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  if (currency !== TAKA) return `${sign}${currency} ${two.format(abs)}`;
  return `${sign}${Number.isInteger(abs) ? formatPrice(abs) : `৳${takaPaisa.format(abs)}`}`;
};

/** A typed amount: "1,250.5" → 1250.5. Empty or nonsense is 0. */
export const parseMoney = (text: string) => {
  const n = Number.parseFloat(text.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? round2(n) : 0;
};

export type PurchaseCharges = {
  discount: number;
  freight: number;
  vatPercent: number;
  adjustment: number;
};

export function purchaseTotals(
  lines: { quantity: number; unitPrice: number }[],
  c: PurchaseCharges,
) {
  const subtotal = round2(
    lines.reduce((n, l) => n + round2(l.quantity * l.unitPrice), 0),
  );
  const vatAmount = round2(
    (Math.max(0, subtotal - c.discount) * c.vatPercent) / 100,
  );
  return {
    subtotal,
    vatAmount,
    total: round2(subtotal - c.discount + c.freight + vatAmount + c.adjustment),
  };
}

/** Still to pay on a purchase, in its currency: after credit notes and payments. */
export const purchaseDue = (p: {
  total: unknown;
  credited: unknown;
  amountPaid: unknown;
}) => round2(Number(p.total) - Number(p.credited) - Number(p.amountPaid));

/**
 * What the supplier's bill costs in taka: the paid part at the taka that left our account,
 * the rest at the purchase's exchange rate. Less what the supplier credited.
 */
export const goodsCost = (p: {
  total: number;
  credited: number;
  amountPaid: number;
  paidTaka: number;
  exchangeRate: number;
}) =>
  Math.round(
    p.paidTaka +
      Math.max(0, p.total - p.credited - p.amountPaid) * p.exchangeRate,
  );

/**
 * The real cost of each line in taka: the bill (with its discount, freight and VAT) plus the
 * import costs, shared by line value. Lines with no prices yet share by quantity.
 */
export function landedCosts(
  lines: { quantity: number; lineTotal: number }[],
  costTaka: number,
) {
  const byValue = lines.reduce((n, l) => n + l.lineTotal, 0);
  const byQty = lines.reduce((n, l) => n + l.quantity, 0);
  return lines.map((l) => {
    const share = byValue
      ? l.lineTotal / byValue
      : byQty
        ? l.quantity / byQty
        : 0;
    const total = costTaka * share;
    return { total, unit: l.quantity ? total / l.quantity : 0 };
  });
}

/** Splits a payment's taka over what it's applied to; the parts add up exactly. */
export function splitTaka(
  parts: number[],
  payment: { amount: number; amountTaka: number },
) {
  let sum = 0;
  let given = 0;
  return parts.map((p) => {
    sum += p;
    const upTo = payment.amount
      ? Math.round((sum / payment.amount) * payment.amountTaka)
      : 0;
    const part = upTo - given;
    given = upTo;
    return part;
  });
}

/* ------------------------------------------------------------ deal profit */

export type DealLine = {
  name: string;
  quantity: number;
  /** Bought for this line: units and their landed cost each. */
  bought: { quantity: number; unitCost: number }[];
  /** Average cost of the same product bought for stock; null when never bought. */
  stockCost: number | null;
};

/** What the sold units cost. Units not bought for the deal count at the stock average. */
export function dealLineCost(l: DealLine) {
  let left = l.quantity;
  let cost = 0;
  for (const b of l.bought) {
    const n = Math.min(left, b.quantity);
    cost += n * b.unitCost;
    left -= n;
  }
  const fromStock = left;
  if (left > 0 && l.stockCost !== null) {
    cost += left * l.stockCost;
    left = 0;
  }
  return {
    cost: Math.round(cost),
    /** Units whose cost comes from the stock average. */
    fromStock: l.stockCost !== null ? fromStock : 0,
    /** Units with no known cost. */
    unknown: left,
  };
}

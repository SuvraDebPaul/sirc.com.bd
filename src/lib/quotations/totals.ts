// src/lib/quotations/totals.ts
// Quotation money maths, shared by the editor (live totals), the server (the saved figures)
// and the PDF, so all three always agree. Whole taka throughout.

export type QuoteLine = {
  quantity: number;
  unitPrice: number;
  /** VAT and AIT apply (default yes). */
  taxable?: boolean;
};

export type QuoteCharges = {
  /** In taka; ignored when discountPercent is set. */
  discount: number;
  /** Discount as a percentage of the subtotal. */
  discountPercent?: number | null;
  deliveryFee: number;
  /** Added on top of the taxed lines (after their share of the discount); 0 for none. */
  vatPercent: number;
  /** Advance income tax, added the same way; 0 for none. */
  aitPercent: number;
  /** Final plus or minus amount (rounding off etc.). */
  adjustment?: number;
};

/** Tax on the discounted subtotal, rounded to whole taka. */
const pct = (base: number, percent: number) =>
  Math.round((base * percent) / 100);

export function quotationTotals(lines: QuoteLine[], c: QuoteCharges) {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const discount = Math.min(
    subtotal,
    Math.max(
      0,
      c.discountPercent ? pct(subtotal, c.discountPercent) : c.discount,
    ),
  );
  // Tax only the taxed lines, after their share of the discount
  const taxedLines = lines
    .filter((l) => l.taxable !== false)
    .reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const taxBase = subtotal
    ? taxedLines - Math.round((discount * taxedLines) / subtotal)
    : 0;
  const vatAmount = pct(taxBase, c.vatPercent);
  const aitAmount = pct(taxBase, c.aitPercent);
  const adjustment = c.adjustment ?? 0;
  const total =
    subtotal - discount + c.deliveryFee + vatAmount + aitAmount + adjustment;
  return {
    subtotal,
    discount,
    deliveryFee: c.deliveryFee,
    taxBase,
    vatAmount,
    aitAmount,
    adjustment,
    total,
  };
}

/** 7.5 → "7.5", 15 → "15": percentages as printed. */
export const formatPercent = (n: number) =>
  Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "");

/* -------------------------------------------------------- amount in words */

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function belowHundred(n: number) {
  if (n < 20) return ONES[n];
  return [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join("-");
}

function belowThousand(n: number) {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", rest ? belowHundred(rest) : ""]
    .filter(Boolean)
    .join(" ");
}

/**
 * The South Asian way, as on Bangladeshi quotations and cheques:
 * 1,52,500 → "Taka One Lakh Fifty-Two Thousand Five Hundred Only".
 */
export function takaInWords(amount: number) {
  let n = Math.round(Math.abs(amount));
  if (n === 0) return "Taka Zero Only";
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  n %= 10_000_000;
  const lakh = Math.floor(n / 100_000);
  n %= 100_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${belowThousand(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (n) parts.push(belowThousand(n));
  return `Taka ${parts.join(" ")} Only`;
}

/** 152500 → "1,52,500" (Bangladeshi grouping), for the PDF and emails. */
export const groupTaka = (n: number) =>
  Math.round(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });

/** 153500 → "153,500.00": the accounts style used on SIRC's printed quotations. */
export const money2 = (n: number) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

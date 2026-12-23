// src/lib/vat/forms.ts
// The figures on VAT forms (Mushak 6.3 and 6.7), shared by the issue form and the server.
// Whole taka. AIT and the invoice's rounding aren't part of a VAT form.
import { TAKA } from "../purchases/money";
import { shareOut } from "../returns/credit";

export type VatLine = {
  name: string;
  unit: string;
  /** 0 when only an amount was credited. */
  quantity: number;
  /** Without VAT. */
  value: number;
  /** Percent; 0 for a line without VAT. */
  rate: number;
  vat: number;
};

export type VatInput = {
  lines: {
    name: string;
    unit: string | null;
    quantity: number;
    /** After its share of the discount, as on the invoice. */
    amount: number;
    taxable: boolean;
  }[];
  /** Delivery and other charges; they carry no VAT on our invoices. */
  extra: number;
  /** VAT added on top of the prices; 0 when there's none or it's inside them. */
  vatAmount: number;
};

/** `included`: the prices already have VAT at `rate` in them. */
export function vatLines(
  d: VatInput,
  rate: number,
  included: boolean,
): VatLine[] {
  const taxed = d.lines.map((l) => (l.taxable && rate > 0 ? l.amount : 0));
  const taxedTotal = taxed.reduce((n, a) => n + a, 0);
  const vat = !rate
    ? 0
    : included
      ? taxedTotal - Math.round((taxedTotal * 100) / (100 + rate))
      : d.vatAmount;
  const parts = shareOut(taxed, vat, TAKA);
  return [
    ...d.lines.map((l, i) => ({
      name: l.name,
      unit: l.unit || "Pcs",
      quantity: l.quantity,
      value: l.amount - (included ? parts[i] : 0),
      rate: taxed[i] ? rate : 0,
      vat: parts[i],
    })),
    ...(d.extra > 0
      ? [
          {
            name: "Delivery and other charges",
            unit: "Job",
            quantity: 1,
            value: d.extra,
            rate: 0,
            vat: 0,
          },
        ]
      : []),
  ];
}

export const vatTotals = (lines: VatLine[]) => {
  const value = lines.reduce((n, l) => n + l.value, 0);
  const vat = lines.reduce((n, l) => n + l.vat, 0);
  return { value, vat, total: value + vat };
};

/** "2026-12-23" → "2026-27" (July to June). */
export function fiscalYearOf(day: string) {
  const [y, m] = day.split("-").map(Number);
  const start = m >= 7 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** "0012/2026-27" */
export const vatNumber = (f: { serial: number; fiscalYear: string }) =>
  `${String(f.serial).padStart(4, "0")}/${f.fiscalYear}`;

/** Thirteen digits, written 000000000-0000; null when it isn't a BIN. */
export function readBin(text: string | null | undefined) {
  const digits = (text ?? "").replace(/[\s-]/g, "");
  return /^\d{13}$/.test(digits)
    ? `${digits.slice(0, 9)}-${digits.slice(9)}`
    : null;
}

/** A buyer's BIN and address are asked for above this value (SRO 135/2024). */
export const BUYER_BIN_FROM = 25_000;
/** Sales above this are also listed in Mushak 6.10. */
export const LARGE_SALE = 200_000;

/** The return for a month is due on the 15th of the next one. */
export function returnDue(month: string) {
  const [y, m] = month.split("-").map(Number);
  const next = m === 12 ? [y + 1, 1] : [y, m + 1];
  return `${next[0]}-${String(next[1]).padStart(2, "0")}-15`;
}

export type VatFormValues = {
  kind: "INVOICE" | "CREDIT";
  /** The invoice or credit note. */
  sourceId: string;
  sourceNumber: string;
  /** "YYYY-MM-DD": the form can't be older. */
  sourceDay: string;
  input: VatInput;
  /** The rate on the invoice, or on its Mushak 6.3; null: it has to be chosen. */
  rate: number | null;
  included: boolean;
  /** The invoice's total, to explain a difference. */
  total: number;
  number: string;
  date: string;
  time: string;
  buyerName: string;
  buyerBin: string;
  buyerAddress: string;
  destination: string;
  vehicle: string;
  signerName: string;
  signerDesignation: string;
  /** Mushak 6.7: the Mushak 6.3's number. */
  against: string | null;
};

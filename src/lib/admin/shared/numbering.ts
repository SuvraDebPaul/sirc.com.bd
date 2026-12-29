// src/lib/admin/shared/numbering.ts
// Running document numbers (QT-0011025, later INV-…, DC-…). Each call takes the next
// number atomically, so two staff saving at once never get the same one.
import "server-only";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";

export type CounterKey =
  | "quotation"
  | "invoice"
  | "payment"
  | "delivery"
  | "purchase"
  | "supplierPayment"
  | "expense"
  | "creditNote"
  | "supplierCredit"
  | "refund"
  | "supplierRefund"
  | "warranty"
  | "repairWarranty"
  | "repairJob";

/** Used when a counter row is missing (a fresh database). */
const DEFAULTS: Record<CounterKey, { prefix: string; next: number }> = {
  quotation: { prefix: "QT-", next: 1 },
  invoice: { prefix: "INV-", next: 1 },
  payment: { prefix: "MR-", next: 1 },
  delivery: { prefix: "DC-", next: 1 },
  purchase: { prefix: "PO-", next: 1 },
  supplierPayment: { prefix: "PV-", next: 1 },
  expense: { prefix: "EXP-", next: 1 },
  creditNote: { prefix: "CN-", next: 1 },
  supplierCredit: { prefix: "SC-", next: 1 },
  refund: { prefix: "RF-", next: 1 },
  supplierRefund: { prefix: "SR-", next: 1 },
  warranty: { prefix: "WC-", next: 1 },
  repairWarranty: { prefix: "RW-", next: 1 },
  repairJob: { prefix: "RJ-", next: 1 },
};

export const formatDocumentNumber = (
  prefix: string,
  n: number,
  digits: number,
) => `${prefix}${String(n).padStart(digits, "0")}`;

/** Reserve and return the next number for a document type. */
export async function nextDocumentNumber(key: CounterKey, db: Db = prisma) {
  const row = await db.documentCounter.upsert({
    where: { key },
    create: { key, ...DEFAULTS[key], next: DEFAULTS[key].next + 1 },
    update: { next: { increment: 1 } },
  });
  return formatDocumentNumber(row.prefix, row.next - 1, row.digits);
}

/**
 * Runs a save that takes its number inside its own transaction (so a refused save leaves no
 * gap). When that number turns out to be used already, steps over it and tries again.
 */
export async function withNumber<T>(key: CounterKey, run: () => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (e) {
      if (!isUniqueClash(e) || attempt >= 4) throw e;
      await nextDocumentNumber(key);
    }
  }
}

/** What the next document will be numbered, without taking it (for Settings). */
export async function peekDocumentCounter(key: CounterKey) {
  const row = await prisma.documentCounter.findUnique({ where: { key } });
  const c = row ?? { ...DEFAULTS[key], digits: 7 };
  return {
    prefix: c.prefix,
    next: c.next,
    digits: c.digits,
    preview: formatDocumentNumber(c.prefix, c.next, c.digits),
  };
}

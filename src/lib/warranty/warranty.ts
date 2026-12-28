// src/lib/warranty/warranty.ts
// Rules shared by the warranty certificate pages (client) and their server code: how long,
// until when, and the wording used until Settings has its own.
import type { WarrantyKind } from "../../../generated/prisma/enums";

export const MAX_REPAIR_MONTHS = 6;
export const MAX_PRODUCT_MONTHS = 120;
/** Days before the end that a certificate shows as ending soon. */
export const ENDING_DAYS = 30;

export const maxMonths = (kind: WarrantyKind) =>
  kind === "REPAIR" ? MAX_REPAIR_MONTHS : MAX_PRODUCT_MONTHS;

export const warrantyTitle: Record<WarrantyKind, string> = {
  PRODUCT: "Warranty Certificate",
  REPAIR: "Repair Service Warranty Certificate",
};

/**
 * The last day of the warranty: 12 months from 27 Dec 2026 is 26 Dec 2027. Starting on a day
 * the last month doesn't have (31 Jan + 1 month), it's that month's last day.
 */
export function warrantyEnd(start: string, months: number) {
  const [y, m, d] = start.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, d > last ? last : d - 1))
    .toISOString()
    .slice(0, 10);
}

/** "1 year", "18 months" */
export function periodText(months: number) {
  const years = months / 12;
  if (Number.isInteger(years) && years > 0)
    return `${years} year${years === 1 ? "" : "s"}`;
  return `${months} month${months === 1 ? "" : "s"}`;
}

/**
 * The months in a quotation's warranty text ("1 year manufacturer's warranty" → 12), 0 when it
 * says there's none, null when it doesn't say.
 */
export function monthsFromText(text: string | null | undefined) {
  if (!text) return null;
  const found = text.match(/(\d{1,3})\s*-?\s*(year|yr|month)/i);
  if (found) {
    const n = Number(found[1]) * (/^m/i.test(found[2]) ? 1 : 12);
    return n >= 1 && n <= MAX_PRODUCT_MONTHS ? n : null;
  }
  return /\b(no|without)\b[^.]*warrant/i.test(text) ? 0 : null;
}

export type WarrantyState = "ACTIVE" | "ENDING" | "ENDED" | "VOID";

/** `today` and `endDate` as YYYY-MM-DD. */
export function warrantyState(
  w: { endDate: string; voided: boolean },
  today: string,
): { state: WarrantyState; label: string; tone: "green" | "amber" | "gray" } {
  if (w.voided) return { state: "VOID", label: "Void", tone: "gray" };
  if (w.endDate < today)
    return { state: "ENDED", label: "Ended", tone: "gray" };
  const days = (Date.parse(w.endDate) - Date.parse(today)) / 86_400_000;
  return days <= ENDING_DAYS
    ? { state: "ENDING", label: "Ends soon", tone: "amber" }
    : { state: "ACTIVE", label: "Active", tone: "green" };
}

export const DEFAULT_WARRANTY_TERMS = `What is covered:
Manufacturing defects and operational failures in normal use during the warranty period. We repair the product, or replace it if it can't be repaired.
What is not covered:
Physical damage, misuse, wrong power supply, power surges, liquid, fire or lightning.
Products opened, modified or repaired by anyone other than us.
Consumables and wearing parts such as batteries, fuses, probes, test leads and sensors, and routine calibration.
Products with a removed or altered serial number.
How to claim:
Contact us with this certificate and the serial number of the product.`;

export const DEFAULT_REPAIR_TERMS = `What is covered:
The repair described above and the parts replaced in it, in normal use during the warranty period. If the same fault comes back, we repair it again free of charge.
What is not covered:
Faults and parts that were not in this repair.
Physical damage, misuse, wrong power supply, power surges, liquid, fire or lightning.
Equipment opened, modified or repaired by anyone else after this repair.
Consumables such as batteries, fuses, probes, test leads and sensors, and routine calibration.
How to claim:
Contact us with this certificate and the serial number of the equipment.`;

/** The certificate form. Dates as YYYY-MM-DD. */
export type WarrantyFormValues = {
  id: string | null;
  number: string;
  /** REPAIR: the repair job it's for, when it was made from one. */
  repairJobId: string | null;
  kind: WarrantyKind;
  customerId: string | null;
  name: string;
  company: string;
  phone: string;
  address: string;
  productName: string;
  brand: string;
  model: string;
  /** One per line. */
  serials: string;
  issueDate: string;
  startDate: string;
  months: number;
  serviceDate: string;
  jobRef: string;
  workDone: string;
  partsReplaced: string;
  terms: string;
  signedById: string;
  /** PRODUCT: its challan and the serial numbers on it for this product. */
  challan: { id: string; number: string; serials: string[] } | null;
};

/** A challan line in the "Make certificates" window. */
export type WarrantyLine = {
  itemId: string;
  name: string;
  quantity: number;
  /** Serial numbers without a certificate yet. */
  serials: string[];
  /** Serial numbers that have one. */
  covered: number;
  /** Suggested period; 0 when the quotation says there's no warranty. */
  months: number;
  /** Where the period comes from. */
  source: string;
};

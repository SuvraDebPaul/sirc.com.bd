// src/lib/stock/stock.ts
// Stock wording and rules shared by the server and the forms. No database access here.
import { serialList } from "@/lib/deliveries/form";
import type { StockReason } from "../../../generated/prisma/enums";

/** How a serial number is compared and stored: "sn  12a" and "SN 12A" are the same unit. */
export const serialKey = (serial: string) =>
  serial.trim().replace(/\s+/g, " ").toUpperCase();

/** The serial numbers in a text box, as keys, in the order typed. */
export const serialKeys = (text: string | null) =>
  serialList(text ?? "").map(serialKey);

/** The first serial number that's there twice. */
export const repeatedSerial = (keys: string[]) =>
  keys.find((k, i) => keys.indexOf(k) !== i);

export const MAX_SERIAL = 80;

export const stockReasonName: Record<StockReason, string> = {
  COUNT: "Stock count",
  RETURN: "Customer return",
  SUPPLIER_RETURN: "Returned to supplier",
  DAMAGED: "Damaged",
  LOST: "Lost",
  OWN_USE: "Own use or demo",
};

/** What each choice on the form does, in the form's order. */
export const stockReasons: { reason: StockReason; label: string }[] = [
  { reason: "COUNT", label: "Set to what I counted" },
  { reason: "RETURN", label: "Add: a customer returned it" },
  { reason: "DAMAGED", label: "Take out: damaged" },
  { reason: "SUPPLIER_RETURN", label: "Take out: returned to supplier" },
  { reason: "OWN_USE", label: "Take out: own use or demo" },
  { reason: "LOST", label: "Take out: lost" },
];

export type StockLevel = {
  /** Units on the shelf by the records; below zero when something wasn't entered. */
  onHand: number;
  /** On confirmed sales orders and not sent yet. */
  promised: number;
  /** Ordered from suppliers and not here yet. */
  incoming: number;
  /** Stock was counted or a purchase received, so onHand means something. */
  counted: boolean;
};

export const noStock: StockLevel = {
  onHand: 0,
  promised: 0,
  incoming: 0,
  counted: false,
};

/** Units free to sell. */
export const available = (s: StockLevel) => s.onHand - s.promised;

export const isLow = (s: StockLevel, reorderLevel: number | null) =>
  s.counted && reorderLevel !== null && available(s) <= reorderLevel;

/** The one thing to know about a product's stock first. */
export function stockState(s: {
  level: StockLevel;
  low: boolean;
  problems: string[];
}): { label: string; tone: "red" | "amber" | "green" | "blue" | "gray" } {
  if (s.problems.length) return { label: "Needs fixing", tone: "red" };
  if (s.low) return { label: "Running low", tone: "amber" };
  if (!s.level.counted)
    return s.level.incoming
      ? { label: "On the way", tone: "blue" }
      : { label: "Not counted", tone: "gray" };
  if (s.level.onHand > 0) return { label: "In stock", tone: "green" };
  return s.level.incoming
    ? { label: "None left, more on the way", tone: "blue" }
    : { label: "None left", tone: "gray" };
}

/** What the delivery challan editor knows about a line's product. */
export type LineStock = {
  productId: string;
  counted: boolean;
  /** Units that can go on this challan (its own units included when it's already out). */
  onHand: number;
  /** Follows serial numbers. */
  serials: boolean;
  /** Serial numbers on the shelf, plus the ones already on this challan. */
  units: string[];
};

type CheckLine = {
  name: string;
  quantity: number;
  serials: string;
  stock: LineStock | null;
};

/**
 * What to warn about before goods leave: too little stock, and missing or unknown serial
 * numbers. Lines of the same product share its stock.
 */
export function stockWarnings(lines: CheckLine[]): string[] {
  const out: string[] = [];
  const wanted = new Map<string, number>();
  for (const l of lines)
    if (l.stock)
      wanted.set(
        l.stock.productId,
        (wanted.get(l.stock.productId) ?? 0) + l.quantity,
      );
  const told = new Set<string>();
  for (const l of lines) {
    const s = l.stock;
    if (!s || !l.quantity) continue;
    const need = wanted.get(s.productId) ?? 0;
    if (s.counted && need > s.onHand && !told.has(s.productId)) {
      told.add(s.productId);
      out.push(
        `${l.name}: ${need} going out, but stock shows ${s.onHand}. A purchase may not be marked received.`,
      );
    }
    if (!s.serials) continue;
    const keys = serialKeys(l.serials);
    const missing = l.quantity - keys.length;
    if (missing > 0)
      out.push(
        `${l.name}: ${missing} serial number${missing === 1 ? "" : "s"} missing.`,
      );
    const unknown = keys.filter((k) => !s.units.includes(k));
    if (unknown.length)
      out.push(
        `${l.name}: ${unknown.slice(0, 5).join(", ")}${unknown.length > 5 ? "…" : ""} ${unknown.length === 1 ? "isn't" : "aren't"} on the stock list. Check the spelling.`,
      );
  }
  return out;
}

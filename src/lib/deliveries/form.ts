// src/lib/deliveries/form.ts
// Shapes shared by the delivery challan editor (client) and its server code.
import type { LineStock } from "@/lib/stock/stock";

/** One order line on the challan editor. */
export type DeliveryLineInput = {
  orderItemId: string;
  name: string;
  model: string;
  brand: string;
  unit: string;
  /** Quantity on the sales order. */
  ordered: number;
  /** Already on other (not cancelled) challans. */
  delivered: number;
  /** On this challan. */
  quantity: number;
  /** What the item includes, one per line. */
  inTheBox: string;
  /** Serial numbers, one per line. */
  serials: string;
  /** Null for items that aren't in the catalogue. */
  stock: LineStock | null;
};

export type DeliveryFormValues = {
  id: string | null;
  /** The challan number, or what the next one will be. */
  number: string;
  orderId: string;
  orderNumber: string;
  quotationNumber: string | null;
  date: string;
  name: string;
  company: string;
  phone: string;
  address: string;
  method: string;
  trackingRef: string;
  notes: string;
  /** Extra accessories supplied, one per line; empty hides the box. */
  accessories: string;
  lines: DeliveryLineInput[];
  /** Choices from Settings. */
  methods: string[];
};

/** Non-empty lines of a serial-number box. */
export const serialList = (text: string) =>
  text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

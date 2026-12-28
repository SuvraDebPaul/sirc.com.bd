// src/lib/deliveries/form.ts
// Shapes shared by the delivery challan editor (client) and its server code.
import type { LineStock } from "@/lib/stock/stock";

/** One line on the challan editor: an order line, or a repaired piece going back. */
export type DeliveryLineInput = {
  /** The order line's id, or the repair job's when there's no sales order. */
  lineId: string;
  name: string;
  model: string;
  brand: string;
  unit: string;
  /** The repair jobs whose equipment this is. */
  repairs: string[];
  /** Repair jobs of this line that aren't finished yet, so they can't go back. */
  unfinished: string[];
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
  /** Null when repaired equipment goes back without a sales order. */
  orderId: string | null;
  orderNumber: string | null;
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

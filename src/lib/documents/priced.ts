// src/lib/documents/priced.ts
// What a quotation and an invoice show the same way: who it's for, the lines and the money.
import "server-only";
import type { ProductStatus } from "@db/enums";
import { shownLine, shownText } from "@/lib/catalog/naming";
import { formatPhone } from "@/lib/forms/phone";

type PartyRow = {
  name: string;
  company: string | null;
  phone: string;
  email: string | null;
  address: string | null;
};

type LineRow = {
  name: string;
  imageUrl: string | null;
  highlights: string | null;
  inTheBox: string | null;
  model: string | null;
  brand: string | null;
  origin: string | null;
  details: string | null;
  unit: string | null;
  taxable: boolean;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  product: { slug: string; status: ProductStatus } | null;
};

type MoneyRow = {
  subtotal: number;
  discount: number;
  discountPercent: number | null;
  deliveryFee: number;
  adjustment: number;
  adjustmentLabel: string | null;
  vatPercent: number;
  vatAmount: number;
  aitPercent: number;
  aitAmount: number;
  total: number;
};

export type PricedDoc = MoneyRow & {
  to: PartyRow;
  attention: string | null;
  subject: string | null;
  items: (Omit<LineRow, "product"> & {
    /** Product page, when the line is a catalogue product that's still published. */
    slug: string | null;
  })[];
  notes: string | null;
  terms: string | null;
};

/** The lines as they're read from the database, in the order they were typed. */
export const pricedItems = {
  orderBy: { position: "asc" },
  include: { product: { select: { slug: true, status: true } } },
} as const;

export const pricedDoc = (
  d: PartyRow &
    MoneyRow &
    Pick<PricedDoc, "attention" | "subject" | "notes" | "terms"> & {
      items: LineRow[];
    },
): PricedDoc => {
  const items = d.items.map(shownLine);
  return {
    to: {
      name: d.name,
      company: d.company,
      phone: formatPhone(d.phone),
      email: d.email,
      address: d.address,
    },
    attention: d.attention,
    subject:
      d.subject &&
      shownText(
        d.subject,
        items.map((i) => i.name),
      ),
    items: items.map((i) => ({
      name: i.name,
      imageUrl: i.imageUrl,
      highlights: i.highlights,
      inTheBox: i.inTheBox,
      model: i.model,
      brand: i.brand,
      origin: i.origin,
      details: i.details,
      unit: i.unit,
      taxable: i.taxable,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
      slug: i.product?.status === "ACTIVE" ? i.product.slug : null,
    })),
    subtotal: d.subtotal,
    discount: d.discount,
    discountPercent: d.discountPercent,
    deliveryFee: d.deliveryFee,
    adjustment: d.adjustment,
    adjustmentLabel: d.adjustmentLabel,
    vatPercent: d.vatPercent,
    vatAmount: d.vatAmount,
    aitPercent: d.aitPercent,
    aitAmount: d.aitAmount,
    total: d.total,
    notes: d.notes,
    terms: d.terms,
  };
};

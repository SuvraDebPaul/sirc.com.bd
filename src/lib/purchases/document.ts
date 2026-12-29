// src/lib/purchases/document.ts
// What our purchase order to a supplier prints. Never mentions the customer or the sales
// order the goods are for: it goes to the supplier.
import {
  type DocHouse,
  docFileName,
  documentHouse,
} from "@/lib/documents/house";
import "server-only";
import { shownLine } from "@/lib/catalog/naming";
import { dayOf } from "@/lib/dates";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { prisma } from "@/lib/prisma";

export type PurchaseDoc = DocHouse & {
  number: string;
  orderDate: string;
  expectedDate: string | null;
  reference: string | null;
  attention: string | null;
  supplier: { name: string; address: string | null };
  currency: string;
  items: {
    name: string;
    model: string | null;
    brand: string | null;
    details: string | null;
    unit: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  subtotal: number;
  discount: number;
  freight: number;
  vatPercent: number;
  vatAmount: number;
  adjustment: number;
  total: number;
  shipping: string | null;
  paymentTerms: string | null;
  deliverTo: string;
  notes: string | null;
  signer: DocSigner | null;
};

export async function loadPurchaseDoc(id: string): Promise<PurchaseDoc | null> {
  const [p, house] = await Promise.all([
    prisma.purchase.findUnique({
      where: { id },
      include: {
        supplier: { select: { name: true, address: true, country: true } },
        items: { orderBy: { position: "asc" } },
        createdBy: signerSelect,
        signedBy: signerSelect,
      },
    }),
    documentHouse(),
  ]);
  if (!p) return null;
  const { address, country, name } = p.supplier;
  const { seller } = house;
  return {
    number: p.number,
    orderDate: dayOf(p.orderDate),
    expectedDate: p.expectedDate ? dayOf(p.expectedDate) : null,
    reference: p.reference,
    attention: p.attention,
    supplier: {
      name,
      // The country on its own line, unless the address already ends with it
      address:
        [
          address,
          country && !address?.toLowerCase().includes(country.toLowerCase())
            ? country
            : null,
        ]
          .filter(Boolean)
          .join("\n") || null,
    },
    currency: p.currency,
    items: p.items.map(shownLine).map((i) => ({
      name: i.name,
      model: i.model,
      brand: i.brand,
      details: i.details,
      unit: i.unit,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      lineTotal: Number(i.lineTotal),
    })),
    subtotal: Number(p.subtotal),
    discount: Number(p.discount),
    freight: Number(p.freight),
    vatPercent: p.vatPercent,
    vatAmount: Number(p.vatAmount),
    adjustment: Number(p.adjustment),
    total: Number(p.total),
    shipping: p.shipping,
    paymentTerms: p.paymentTerms,
    deliverTo: p.deliverTo || `${seller.name}\n${seller.address}`,
    notes: p.notes,
    signer: toSigner(p.signedBy ?? p.createdBy),
    ...house,
  };
}

/** "SIRC-Purchase-Order-PO-0000001.pdf" */
export const purchaseFileName = (number: string, pad = false) =>
  docFileName("Purchase-Order", number, pad);

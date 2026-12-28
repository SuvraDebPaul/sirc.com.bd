// src/lib/purchases/document.ts
// What our purchase order to a supplier prints. Never mentions the customer or the sales
// order the goods are for: it goes to the supplier.
import "server-only";
import { siteConfig } from "@/config/site";
import { shownLine } from "@/lib/catalog/naming";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import { prisma } from "@/lib/prisma";
import { dayOf } from "@/lib/quotations/dates";
import type { QuotationDoc } from "@/lib/quotations/document";
import { getSiteSettings } from "@/lib/settings";

export type PurchaseDoc = {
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
  pad: QuotationDoc["pad"];
  letterhead: QuotationDoc["letterhead"];
  seller: QuotationDoc["seller"];
};

export async function loadPurchaseDoc(id: string): Promise<PurchaseDoc | null> {
  const [p, settings, pad] = await Promise.all([
    prisma.purchase.findUnique({
      where: { id },
      include: {
        supplier: { select: { name: true, address: true, country: true } },
        items: { orderBy: { position: "asc" } },
        createdBy: signerSelect,
        signedBy: signerSelect,
      },
    }),
    getSiteSettings(),
    prisma.siteSettings.findUnique({
      where: { id: 1 },
      select: { padTopMm: true, padBottomMm: true, letterheadUrl: true },
    }),
  ]);
  if (!p) return null;
  const { contact, company } = settings;
  const { address, country, name } = p.supplier;
  const seller = {
    name: company.legalName || siteConfig.name,
    address: contact.address,
    phone: contact.phoneDisplay,
    email: contact.email,
    website: new URL(siteConfig.url).host,
    tradeLicence: company.tradeLicence,
    whatsapp: contact.whatsapp,
  };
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
    pad: { topMm: pad?.padTopMm ?? 45, bottomMm: pad?.padBottomMm ?? 25 },
    letterhead: pad?.letterheadUrl
      ? letterheadImageUrl(pad.letterheadUrl)
      : null,
    seller,
  };
}

/** "SIRC-Purchase-Order-PO-0000001.pdf" */
export const purchaseFileName = (number: string, pad = false) =>
  `SIRC-Purchase-Order-${number}${pad ? "-without-pad" : ""}.pdf`;

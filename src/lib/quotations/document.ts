// src/lib/quotations/document.ts
// Everything a quotation document shows (the PDF, the customer's page, the email), loaded in
// one place. Callers check access themselves: staff by session, customers by link token.
import "server-only";
import { siteConfig } from "@/config/site";
import { formatPhone } from "@/lib/admin/format";
import { shownLine, shownText } from "@/lib/catalog/naming";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import type { QuotationStatus } from "../../../generated/prisma/enums";
import { dayOf } from "./dates";

export type QuotationDoc = {
  id: string;
  number: string;
  status: QuotationStatus;
  /** "YYYY-MM-DD", the date printed on the quotation. */
  quoteDate: string;
  /** The customer's own reference, if given. */
  reference: string | null;
  /** "YYYY-MM-DD", last valid day. */
  validUntil: string;
  publicToken: string;
  acceptedAt: Date | null;
  acceptNote: string | null;
  declinedAt: Date | null;
  orderNumber: string | null;
  to: {
    name: string;
    company: string | null;
    phone: string;
    email: string | null;
    address: string | null;
  };
  attention: string | null;
  subject: string | null;
  /** The customer's request number, when this answers one. */
  requestRef: string | null;
  items: {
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
    /** Product page, when the line is a catalogue product that's still published. */
    slug: string | null;
  }[];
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
  deliveryTime: string | null;
  warranty: string | null;
  paymentTerms: string | null;
  notes: string | null;
  terms: string | null;
  preparedBy: string | null;
  /** The signature block: whoever is set to sign, else whoever made it. */
  signer: DocSigner | null;
  /** Closing paragraph from Settings. */
  closing: string;
  /** Blank margins for the "pad" print, in mm. */
  pad: { topMm: number; bottomMm: number };
  /** The uploaded letterhead artwork, ready for the PDF; null uses the built-in drawing. */
  letterhead: string | null;
  seller: {
    name: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    tradeLicence: string;
    whatsapp: string;
  };
};

export async function loadQuotationDoc(
  where: { id: string } | { publicToken: string },
): Promise<QuotationDoc | null> {
  const [q, settings] = await Promise.all([
    prisma.quotation.findUnique({
      where,
      include: {
        items: {
          orderBy: { position: "asc" },
          include: { product: { select: { slug: true, status: true } } },
        },
        createdBy: signerSelect,
        signedBy: signerSelect,
        quoteRequest: { select: { reference: true } },
        order: { select: { number: true } },
      },
    }),
    getSiteSettings(),
  ]);
  if (!q) return null;
  const sign = q.signedBy ?? q.createdBy;
  const sales = await prisma.siteSettings.findUnique({
    where: { id: 1 },
    select: {
      quoteClosing: true,
      padTopMm: true,
      padBottomMm: true,
      letterheadUrl: true,
    },
  });
  const { contact, company } = settings;
  return {
    id: q.id,
    number: q.number,
    status: q.status,
    quoteDate: dayOf(q.quoteDate),
    reference: q.reference,
    validUntil: dayOf(q.validUntil),
    publicToken: q.publicToken,
    acceptedAt: q.acceptedAt,
    acceptNote: q.acceptNote,
    declinedAt: q.declinedAt,
    orderNumber: q.order?.number ?? null,
    to: {
      name: q.name,
      company: q.company,
      phone: formatPhone(q.phone),
      email: q.email,
      address: q.address,
    },
    attention: q.attention,
    subject:
      q.subject &&
      shownText(
        q.subject,
        q.items.map((i) => shownLine(i).name),
      ),
    requestRef: q.quoteRequest?.reference ?? null,
    items: q.items.map(shownLine).map((i) => ({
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
    subtotal: q.subtotal,
    discount: q.discount,
    discountPercent: q.discountPercent,
    deliveryFee: q.deliveryFee,
    adjustment: q.adjustment,
    adjustmentLabel: q.adjustmentLabel,
    vatPercent: q.vatPercent,
    vatAmount: q.vatAmount,
    aitPercent: q.aitPercent,
    aitAmount: q.aitAmount,
    total: q.total,
    deliveryTime: q.deliveryTime,
    warranty: q.warranty,
    paymentTerms: q.paymentTerms,
    notes: q.notes,
    terms: q.terms,
    preparedBy: q.createdBy?.name ?? null,
    signer: toSigner(sign),
    closing: sales?.quoteClosing ?? "",
    pad: { topMm: sales?.padTopMm ?? 45, bottomMm: sales?.padBottomMm ?? 25 },
    letterhead: sales?.letterheadUrl
      ? letterheadImageUrl(sales.letterheadUrl)
      : null,
    seller: {
      name: company.legalName || siteConfig.name,
      address: contact.address,
      phone: contact.phoneDisplay,
      email: contact.email,
      website: new URL(siteConfig.url).host,
      tradeLicence: company.tradeLicence,
      whatsapp: contact.whatsapp,
    },
  };
}

/** "SIRC-Quotation-QT-0011025.pdf", "…-without-pad.pdf" for printing on the pre-printed pad. */
export const quotationFileName = (number: string, pad = false) =>
  `SIRC-Quotation-${number}${pad ? "-without-pad" : ""}.pdf`;

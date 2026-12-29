// src/lib/quotations/document.ts
// Everything a quotation document shows (the PDF, the customer's page, the email), loaded in
// one place. Callers check access themselves: staff by session, customers by link token.

import {
  type DocHouse,
  docFileName,
  documentHouse,
} from "@/lib/documents/house";
import { type PricedDoc, pricedDoc, pricedItems } from "@/lib/documents/priced";
import "server-only";
import type { QuotationStatus } from "@db/enums";
import { dayOf } from "@/lib/dates";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { prisma } from "@/lib/prisma";

export type QuotationDoc = DocHouse &
  PricedDoc & {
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
    /** The customer's request number, when this answers one. */
    requestRef: string | null;
    deliveryTime: string | null;
    warranty: string | null;
    paymentTerms: string | null;
    preparedBy: string | null;
    /** The signature block: whoever is set to sign, else whoever made it. */
    signer: DocSigner | null;
    /** Closing paragraph from Settings. */
    closing: string;
  };

export async function loadQuotationDoc(
  where: { id: string } | { publicToken: string },
): Promise<QuotationDoc | null> {
  const [q, house, sales] = await Promise.all([
    prisma.quotation.findUnique({
      where,
      include: {
        items: pricedItems,
        createdBy: signerSelect,
        signedBy: signerSelect,
        quoteRequest: { select: { reference: true } },
        order: { select: { number: true } },
      },
    }),
    documentHouse(),
    prisma.siteSettings.findUnique({
      where: { id: 1 },
      select: { quoteClosing: true },
    }),
  ]);
  if (!q) return null;
  const sign = q.signedBy ?? q.createdBy;
  return {
    ...pricedDoc(q),
    ...house,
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
    requestRef: q.quoteRequest?.reference ?? null,
    deliveryTime: q.deliveryTime,
    warranty: q.warranty,
    paymentTerms: q.paymentTerms,
    preparedBy: q.createdBy?.name ?? null,
    signer: toSigner(sign),
    closing: sales?.quoteClosing ?? "",
  };
}

/** "SIRC-Quotation-QT-0011025.pdf", "…-without-pad.pdf" for printing on the pre-printed pad. */
export const quotationFileName = (number: string, pad = false) =>
  docFileName("Quotation", number, pad);

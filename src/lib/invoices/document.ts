// src/lib/invoices/document.ts
// Everything an invoice shows (PDF, customer page, detail page), loaded in one place.
// Callers check access themselves: staff by session, customers by link token.

import {
  type DocHouse,
  docFileName,
  documentHouse,
} from "@/lib/documents/house";
import type { PrintDoc } from "@/lib/documents/pdf/priced";
import { type PricedDoc, pricedDoc, pricedItems } from "@/lib/documents/priced";
import { paymentTermName } from "@/lib/invoices/terms";
import "server-only";
import type { InvoiceStatus } from "@db/enums";
import { dayOf, formatDay } from "@/lib/dates";
import { type PoRef, poSelect, toPo } from "@/lib/documents/customer-po";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { prisma } from "@/lib/prisma";
import { getPaymentTerms } from "@/lib/settings";
import { invoiceDue } from "./terms";

export type InvoiceDoc = DocHouse &
  PricedDoc & {
    id: string;
    number: string;
    publicToken: string;
    preparedBy: string | null;
    signer: DocSigner | null;
    closing: string;
    status: InvoiceStatus;
    /** "YYYY-MM-DD" */
    invoiceDate: string;
    dueDate: string;
    /** "Net 30" */
    termName: string;
    /** Printed "Order Number": the quotation number or the customer's PO. */
    orderNumber: string | null;
    quotation: { id: string; number: string } | null;
    order: { id: string; number: string } | null;
    /** The customer's purchase order it bills. */
    po: PoRef | null;
    customerId: string;
    amountPaid: number;
    /** Taken off by credit notes. */
    credited: number;
    creditNotes: {
      id: string;
      number: string;
      date: string;
      reason: string;
      total: number;
    }[];
    balance: number;
    sentAt: Date | null;
    payments: {
      id: string;
      number: string;
      date: string;
      mode: string;
      reference: string | null;
      amount: number;
    }[];
  };

export async function loadInvoiceDoc(
  where: { id: string } | { publicToken: string },
): Promise<InvoiceDoc | null> {
  const [inv, house, terms] = await Promise.all([
    prisma.invoice.findUnique({
      where,
      include: {
        items: pricedItems,
        createdBy: signerSelect,
        signedBy: signerSelect,
        quotation: { select: { id: true, number: true, customerPo: poSelect } },
        order: {
          select: {
            id: true,
            number: true,
            quotation: { select: { customerPo: poSelect } },
          },
        },
        creditNotes: {
          orderBy: [{ date: "asc" }, { number: "asc" }],
          select: {
            id: true,
            number: true,
            date: true,
            reason: true,
            total: true,
          },
        },
        allocations: {
          orderBy: { payment: { date: "asc" } },
          select: {
            amount: true,
            payment: {
              select: {
                id: true,
                number: true,
                date: true,
                mode: true,
                reference: true,
              },
            },
          },
        },
      },
    }),
    documentHouse(),
    getPaymentTerms(),
  ]);
  if (!inv) return null;
  const sign = inv.signedBy ?? inv.createdBy;
  return {
    ...pricedDoc(inv),
    ...house,
    id: inv.id,
    number: inv.number,
    status: inv.status,
    invoiceDate: dayOf(inv.invoiceDate),
    dueDate: dayOf(inv.dueDate),
    termName: paymentTermName(inv.paymentTermDays, terms),
    orderNumber: inv.orderNumber,
    quotation: inv.quotation,
    order: inv.order,
    po: toPo(inv.quotation?.customerPo ?? inv.order?.quotation?.customerPo),
    customerId: inv.customerId,
    publicToken: inv.publicToken,
    sentAt: inv.sentAt,
    amountPaid: inv.amountPaid,
    credited: inv.credited,
    creditNotes: inv.creditNotes.map((c) => ({
      ...c,
      date: dayOf(c.date),
      total: Number(c.total),
    })),
    balance: invoiceDue(inv),
    payments: inv.allocations.map((a) => ({
      id: a.payment.id,
      number: a.payment.number,
      date: dayOf(a.payment.date),
      mode: a.payment.mode,
      reference: a.payment.reference,
      amount: a.amount,
    })),
    preparedBy: inv.createdBy?.name ?? null,
    signer: toSigner(sign),
    closing: "",
  };
}

/** The invoice in the shared PDF layout. */
export const invoicePrintDoc = (inv: InvoiceDoc): PrintDoc => ({
  ...inv,
  // Invoices don't print these; the contact goes under the company name
  attention: null,
  subject: null,
  kind: "Invoice",
  forLabel: "Bill To",
  dates: [
    ["Invoice Date :", formatDay(inv.invoiceDate)],
    ["Terms :", inv.termName],
    ["Due Date :", formatDay(inv.dueDate)],
    ...(inv.orderNumber
      ? [["Order Number :", inv.orderNumber] as [string, string]]
      : []),
  ],
  quick: [],
  paid: inv.amountPaid,
  credited: inv.credited,
});

/** "SIRC-Invoice-INV-000012.pdf", "…-without-pad.pdf" for printing on the pre-printed pad. */
export const invoiceFileName = (number: string, pad = false) =>
  docFileName("Invoice", number, pad);

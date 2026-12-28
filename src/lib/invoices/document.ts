// src/lib/invoices/document.ts
// Everything an invoice shows (PDF, customer page, detail page), loaded in one place.
// Callers check access themselves: staff by session, customers by link token.
import "server-only";
import { siteConfig } from "@/config/site";
import { formatPhone } from "@/lib/admin/format";
import { paymentTermName } from "@/lib/admin/labels";
import { shownLine, shownText } from "@/lib/catalog/naming";
import { type PoRef, poSelect, toPo } from "@/lib/customer-po/po";
import { signerSelect, toSigner } from "@/lib/documents/signer";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import { prisma } from "@/lib/prisma";
import { dayOf, formatDay } from "@/lib/quotations/dates";
import type { QuotationDoc } from "@/lib/quotations/document";
import type { PrintDoc } from "@/lib/quotations/pdf";
import { getSiteSettings, paymentTermsFrom } from "@/lib/settings";
import type { InvoiceStatus } from "../../../generated/prisma/enums";
import { invoiceDue } from "./terms";

export type InvoiceDoc = Omit<
  QuotationDoc,
  | "status"
  | "quoteDate"
  | "reference"
  | "validUntil"
  | "acceptedAt"
  | "acceptNote"
  | "declinedAt"
  | "orderNumber"
  | "requestRef"
  | "deliveryTime"
  | "warranty"
  | "paymentTerms"
> & {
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
  const [inv, settings, pad] = await Promise.all([
    prisma.invoice.findUnique({
      where,
      include: {
        items: {
          orderBy: { position: "asc" },
          include: { product: { select: { slug: true, status: true } } },
        },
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
    getSiteSettings(),
    prisma.siteSettings.findUnique({
      where: { id: 1 },
      select: {
        padTopMm: true,
        padBottomMm: true,
        letterheadUrl: true,
        paymentTermOptions: true,
      },
    }),
  ]);
  if (!inv) return null;
  const sign = inv.signedBy ?? inv.createdBy;
  const { contact, company } = settings;
  return {
    id: inv.id,
    number: inv.number,
    status: inv.status,
    invoiceDate: dayOf(inv.invoiceDate),
    dueDate: dayOf(inv.dueDate),
    termName: paymentTermName(
      inv.paymentTermDays,
      paymentTermsFrom(pad?.paymentTermOptions),
    ),
    orderNumber: inv.orderNumber,
    quotation: inv.quotation,
    order: inv.order,
    po: toPo(inv.quotation?.customerPo ?? inv.order?.quotation?.customerPo),
    customerId: inv.customerId,
    publicToken: inv.publicToken,
    sentAt: inv.sentAt,
    to: {
      name: inv.name,
      company: inv.company,
      phone: formatPhone(inv.phone),
      email: inv.email,
      address: inv.address,
    },
    attention: inv.attention,
    subject:
      inv.subject &&
      shownText(
        inv.subject,
        inv.items.map((i) => shownLine(i).name),
      ),
    items: inv.items.map(shownLine).map((i) => ({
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
    subtotal: inv.subtotal,
    discount: inv.discount,
    discountPercent: inv.discountPercent,
    deliveryFee: inv.deliveryFee,
    adjustment: inv.adjustment,
    adjustmentLabel: inv.adjustmentLabel,
    vatPercent: inv.vatPercent,
    vatAmount: inv.vatAmount,
    aitPercent: inv.aitPercent,
    aitAmount: inv.aitAmount,
    total: inv.total,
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
    notes: inv.notes,
    terms: inv.terms,
    preparedBy: inv.createdBy?.name ?? null,
    signer: toSigner(sign),
    closing: "",
    pad: { topMm: pad?.padTopMm ?? 45, bottomMm: pad?.padBottomMm ?? 25 },
    letterhead: pad?.letterheadUrl
      ? letterheadImageUrl(pad.letterheadUrl)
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
  `SIRC-Invoice-${number}${pad ? "-without-pad" : ""}.pdf`;

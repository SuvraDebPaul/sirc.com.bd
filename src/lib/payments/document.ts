// src/lib/payments/document.ts
// A payment received, as its money receipt shows it (PDF and detail page).
import "server-only";
import { siteConfig } from "@/config/site";
import { formatPhone } from "@/lib/admin/format";
import { type PoRef, poSelect, toPo } from "@/lib/customer-po/po";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import { prisma } from "@/lib/prisma";
import { dayOf } from "@/lib/quotations/dates";
import type { QuotationDoc } from "@/lib/quotations/document";
import { getSalesSettings, getSiteSettings } from "@/lib/settings";
import { unusedOf } from "./unused";

export type ReceiptDoc = {
  id: string;
  number: string;
  /** "YYYY-MM-DD" */
  date: string;
  amount: number;
  bankCharges: number;
  /** VAT and AIT the customer kept back. */
  taxDeducted: number;
  mode: string;
  reference: string | null;
  account: { id: string; name: string } | null;
  notes: string | null;
  customerId: string;
  from: {
    name: string;
    company: string | null;
    phone: string;
    email: string | null;
    address: string | null;
  };
  allocations: {
    invoiceId: string;
    invoiceNumber: string;
    invoiceDate: string;
    invoiceTotal: number;
    /** The purchase order the invoice bills. */
    po: PoRef | null;
    amount: number;
  }[];
  /** Not applied to any invoice: an advance the customer can use later. */
  unused: number;
  /** Paid back to the customer out of it. */
  refunds: { id: string; number: string; date: string; amount: number }[];
  /** The purchase order the advance was paid against. */
  po: PoRef | null;
  receivedBy: DocSigner | null;
  recordedAt: Date;
  receiptNote: string;
  pad: QuotationDoc["pad"];
  letterhead: QuotationDoc["letterhead"];
  seller: QuotationDoc["seller"];
};

export async function loadReceiptDoc(id: string): Promise<ReceiptDoc | null> {
  const [p, settings, sales, pad] = await Promise.all([
    prisma.paymentReceived.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            name: true,
            company: true,
            phone: true,
            email: true,
            address: true,
            city: true,
          },
        },
        account: { select: { id: true, name: true } },
        refunds: {
          orderBy: { refund: { date: "asc" } },
          select: {
            amount: true,
            refund: { select: { id: true, number: true, date: true } },
          },
        },
        recordedBy: signerSelect,
        po: poSelect,
        allocations: {
          orderBy: { invoice: { invoiceDate: "asc" } },
          select: {
            amount: true,
            invoice: {
              select: {
                id: true,
                number: true,
                invoiceDate: true,
                total: true,
                quotation: { select: { customerPo: poSelect } },
                order: {
                  select: { quotation: { select: { customerPo: poSelect } } },
                },
              },
            },
          },
        },
      },
    }),
    getSiteSettings(),
    getSalesSettings(),
    prisma.siteSettings.findUnique({
      where: { id: 1 },
      select: { padTopMm: true, padBottomMm: true, letterheadUrl: true },
    }),
  ]);
  if (!p) return null;
  const { contact, company } = settings;
  return {
    id: p.id,
    number: p.number,
    date: dayOf(p.date),
    amount: p.amount,
    bankCharges: p.bankCharges,
    taxDeducted: p.taxDeducted,
    mode: p.mode,
    reference: p.reference,
    account: p.account,
    notes: p.notes,
    customerId: p.customerId,
    from: {
      name: p.customer.name,
      company: p.customer.company,
      phone: formatPhone(p.customer.phone),
      email: p.customer.email,
      address: p.customer.address ?? p.customer.city,
    },
    allocations: p.allocations.map((a) => ({
      invoiceId: a.invoice.id,
      invoiceNumber: a.invoice.number,
      invoiceDate: dayOf(a.invoice.invoiceDate),
      invoiceTotal: a.invoice.total,
      po: toPo(
        a.invoice.quotation?.customerPo ??
          a.invoice.order?.quotation?.customerPo,
      ),
      amount: a.amount,
    })),
    unused: unusedOf(p),
    refunds: p.refunds.map((r) => ({
      id: r.refund.id,
      number: r.refund.number,
      date: dayOf(r.refund.date),
      amount: Number(r.amount),
    })),
    po: toPo(p.po),
    receivedBy: toSigner(p.recordedBy),
    recordedAt: p.createdAt,
    receiptNote: sales.receiptNote,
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

/** "SIRC-Receipt-MR-00002.pdf" */
export const receiptFileName = (number: string, pad = false) =>
  `SIRC-Receipt-${number}${pad ? "-without-pad" : ""}.pdf`;

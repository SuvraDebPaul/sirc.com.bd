// src/lib/admin/settings.ts
// The values the /admin/settings form starts from (read fresh, not from the storefront cache).
import "server-only";
import { io } from "next/cache";
import { type DeliverySettings, defaultDelivery } from "@/config/commerce";
import {
  type CompanyDetails,
  defaultCompany,
  defaultContact,
  type SocialKey,
} from "@/config/site";
import { requireAdmin } from "@/lib/auth/session";
import { mailConfigured } from "@/lib/mail/send";
import { prisma } from "@/lib/prisma";
import {
  companyFromRow,
  deliveryFromRow,
  type SalesSettings,
  salesFromRow,
  socialFromRow,
} from "@/lib/settings";
import { listMoneyAccounts, type MoneyAccountRow } from "./money-accounts";
import { peekDocumentCounter } from "./numbering";

type Counter = Awaited<ReturnType<typeof peekDocumentCounter>>;

export type SettingsValues = {
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  hours: string;
  delivery: DeliverySettings;
  social: Record<SocialKey, string>;
  company: CompanyDetails;
  sales: SalesSettings;
  /** Quotation numbering: the next number and how it's written. */
  invoiceCounter: Counter;
  paymentCounter: Counter;
  deliveryCounter: Counter;
  purchaseCounter: Counter;
  supplierPaymentCounter: Counter;
  expenseCounter: Counter;
  creditNoteCounter: Counter;
  supplierCreditCounter: Counter;
  refundCounter: Counter;
  supplierRefundCounter: Counter;
  warrantyCounter: Counter;
  repairWarrantyCounter: Counter;
  repairJobCounter: Counter;
  quoteCounter: {
    prefix: string;
    next: number;
    digits: number;
    preview: string;
  };
  moneyAccounts: MoneyAccountRow[];
  /** Whether the server can send email (SMTP settings present). */
  mailReady: boolean;
  /** Whether the server can be started by the morning schedule (CRON_SECRET present). */
  cronReady: boolean;
  updatedAt: Date | null;
  updatedBy: string | null;
};

export async function getSettingsForEdit(): Promise<SettingsValues> {
  await requireAdmin();
  await io();
  const row = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  if (!row) {
    return {
      ...defaultContact,
      phone: defaultContact.phoneDisplay,
      delivery: defaultDelivery,
      social: socialFromRow(null),
      company: defaultCompany,
      sales: salesFromRow(null),
      quoteCounter: await peekDocumentCounter("quotation"),
      invoiceCounter: await peekDocumentCounter("invoice"),
      paymentCounter: await peekDocumentCounter("payment"),
      deliveryCounter: await peekDocumentCounter("delivery"),
      purchaseCounter: await peekDocumentCounter("purchase"),
      supplierPaymentCounter: await peekDocumentCounter("supplierPayment"),
      expenseCounter: await peekDocumentCounter("expense"),
      creditNoteCounter: await peekDocumentCounter("creditNote"),
      supplierCreditCounter: await peekDocumentCounter("supplierCredit"),
      refundCounter: await peekDocumentCounter("refund"),
      supplierRefundCounter: await peekDocumentCounter("supplierRefund"),
      warrantyCounter: await peekDocumentCounter("warranty"),
      repairWarrantyCounter: await peekDocumentCounter("repairWarranty"),
      repairJobCounter: await peekDocumentCounter("repairJob"),
      moneyAccounts: await listMoneyAccounts(),
      mailReady: mailConfigured(),
      cronReady: Boolean(process.env.CRON_SECRET),
      updatedAt: null,
      updatedBy: null,
    };
  }
  const editor = row.updatedById
    ? await prisma.staff.findUnique({
        where: { id: row.updatedById },
        select: { name: true },
      })
    : null;
  return {
    phone: row.phone,
    whatsapp: row.whatsapp,
    email: row.email,
    address: row.address,
    hours: row.hours,
    delivery: deliveryFromRow(row),
    social: socialFromRow(row),
    company: companyFromRow(row),
    sales: salesFromRow(row),
    quoteCounter: await peekDocumentCounter("quotation"),
    invoiceCounter: await peekDocumentCounter("invoice"),
    paymentCounter: await peekDocumentCounter("payment"),
    deliveryCounter: await peekDocumentCounter("delivery"),
    purchaseCounter: await peekDocumentCounter("purchase"),
    supplierPaymentCounter: await peekDocumentCounter("supplierPayment"),
    expenseCounter: await peekDocumentCounter("expense"),
    creditNoteCounter: await peekDocumentCounter("creditNote"),
    supplierCreditCounter: await peekDocumentCounter("supplierCredit"),
    refundCounter: await peekDocumentCounter("refund"),
    supplierRefundCounter: await peekDocumentCounter("supplierRefund"),
    warrantyCounter: await peekDocumentCounter("warranty"),
    repairWarrantyCounter: await peekDocumentCounter("repairWarranty"),
    repairJobCounter: await peekDocumentCounter("repairJob"),
    moneyAccounts: await listMoneyAccounts(),
    mailReady: mailConfigured(),
    cronReady: Boolean(process.env.CRON_SECRET),
    updatedAt: row.updatedAt,
    updatedBy: editor?.name ?? null,
  };
}

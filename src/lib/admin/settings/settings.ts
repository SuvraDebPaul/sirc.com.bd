// src/lib/admin/settings/settings.ts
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
import {
  listMoneyAccounts,
  type MoneyAccountRow,
} from "@/lib/admin/accounts/money-accounts";
import { peekDocumentCounter } from "@/lib/admin/shared/numbering";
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

/** The number the next document of each kind gets. */
const counters = {
  quoteCounter: "quotation",
  invoiceCounter: "invoice",
  paymentCounter: "payment",
  deliveryCounter: "delivery",
  purchaseCounter: "purchase",
  supplierPaymentCounter: "supplierPayment",
  expenseCounter: "expense",
  creditNoteCounter: "creditNote",
  supplierCreditCounter: "supplierCredit",
  refundCounter: "refund",
  supplierRefundCounter: "supplierRefund",
  warrantyCounter: "warranty",
  repairWarrantyCounter: "repairWarranty",
  repairJobCounter: "repairJob",
} as const;

async function nextNumbers() {
  const next = await Promise.all(
    Object.entries(counters).map(
      async ([key, kind]) => [key, await peekDocumentCounter(kind)] as const,
    ),
  );
  return Object.fromEntries(next) as Record<
    keyof typeof counters,
    Awaited<ReturnType<typeof peekDocumentCounter>>
  >;
}

export async function getSettingsForEdit(): Promise<SettingsValues> {
  await requireAdmin();
  await io();
  const [row, numbers, moneyAccounts] = await Promise.all([
    prisma.siteSettings.findUnique({ where: { id: 1 } }),
    nextNumbers(),
    listMoneyAccounts(),
  ]);
  const editor = row?.updatedById
    ? await prisma.staff.findUnique({
        where: { id: row.updatedById },
        select: { name: true },
      })
    : null;
  return {
    ...numbers,
    moneyAccounts,
    mailReady: mailConfigured(),
    cronReady: Boolean(process.env.CRON_SECRET),
    sales: salesFromRow(row),
    social: socialFromRow(row),
    updatedAt: row?.updatedAt ?? null,
    updatedBy: editor?.name ?? null,
    ...(row
      ? {
          phone: row.phone,
          whatsapp: row.whatsapp,
          email: row.email,
          address: row.address,
          hours: row.hours,
          delivery: deliveryFromRow(row),
          company: companyFromRow(row),
        }
      : {
          ...defaultContact,
          phone: defaultContact.phoneDisplay,
          delivery: defaultDelivery,
          company: defaultCompany,
        }),
  };
}

// src/lib/settings.ts
// Business details and delivery charges from /admin/settings, for the storefront.
// Cached until the settings are saved again (the "settings" tag), so pages stay static.
import { label } from "@/lib/catalog/labels";
import { defaultPaymentTerms, type PaymentTerm } from "@/lib/invoices/terms";
import "server-only";
import type { SiteSettings as SettingsRow } from "@db/client";
import { cacheLife, cacheTag } from "next/cache";
import {
  type DeliverySettings,
  defaultDelivery,
  deliveryAreas,
} from "@/config/commerce";
import {
  type CompanyDetails,
  type ContactDetails,
  defaultCompany,
  defaultContact,
  type SocialKey,
  type SocialLink,
  socialNetworks,
  telNumber,
} from "@/config/site";
import { sanitizePairs } from "@/lib/content/pairs";
import { prisma } from "@/lib/prisma";
import { defaultExpenseCategories } from "@/lib/purchases/form";
import { DEFAULT_RECEIPT_NOTE } from "@/lib/repairs/repairs";
import {
  DEFAULT_REPAIR_TERMS,
  DEFAULT_WARRANTY_TERMS,
  MAX_REPAIR_MONTHS,
} from "@/lib/warranty/warranty";

export type SiteSettings = {
  contact: ContactDetails;
  company: CompanyDetails;
  delivery: DeliverySettings;
  /** Only the networks with a link. */
  social: SocialLink[];
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** Saved fees and times per area; areas missing from the row keep their defaults. */
export function deliveryFromRow(row: SettingsRow): DeliverySettings {
  const saved = new Map(
    (Array.isArray(row.deliveryZones) ? row.deliveryZones : []).map((z) => {
      const r = asRecord(z);
      return [String(r.id), r] as const;
    }),
  );
  return {
    zones: deliveryAreas.map((area) => {
      const z = saved.get(area.id) ?? {};
      return {
        ...area,
        fee: Number.isFinite(Number(z.fee)) ? Number(z.fee) : area.fee,
        eta: typeof z.eta === "string" && z.eta ? z.eta : area.eta,
      };
    }),
    freeFrom: row.freeDeliveryFrom,
  };
}

/** Company facts as saved (empty values stay empty: they hide that detail). */
export function companyFromRow(row: SettingsRow): CompanyDetails {
  return {
    legalName: row.legalName,
    foundedYear: row.foundedYear,
    mapUrl: row.mapUrl,
    tradeLicence: row.tradeLicence,
    stats: sanitizePairs(row.aboutStats, { max: 6, title: 20, body: 60 }).map(
      (s) => ({ value: s.title, label: s.body }),
    ),
    values: sanitizePairs(row.aboutValues, { max: 8, title: 80, body: 300 }),
  };
}

/** The quotation fields that offer a list of ready-made choices. */
export type QuoteChoice = "delivery" | "warranty" | "payment";

/** Non-empty lines of a settings text box, without repeats. */
const lines = (text: string | null | undefined) => [
  ...new Set(
    (text ?? "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean),
  ),
];

/** Quotation defaults and who gets the staff alerts (back office only, never cached). */
export type SalesSettings = {
  /** Lower-case addresses for new-order, quote-request and accepted-quotation alerts. */
  alertEmails: string[];
  /** Lower-case addresses that get the to-do list every morning. */
  reminderEmails: string[];
  /** Days without an answer before a quotation or lead is on the to-do list. */
  reminderDays: number;
  /** Days a new quotation's prices hold. */
  quoteValidDays: number;
  /** Terms pre-filled on new quotations. */
  quoteTerms: string;
  /** Closing paragraph under the signature. */
  quoteClosing: string;
  /** Customer notes pre-filled on new quotations. */
  quoteNotes: string;
  /** VAT / AIT % pre-filled on new quotations. */
  quoteVatPercent: number;
  quoteAitPercent: number;
  /** Choices offered on quotations, and the one pre-filled on new ones ("" = none). */
  quoteChoices: Record<QuoteChoice, { options: string[]; preset: string }>;
  /** Invoice defaults. */
  invoiceTerms: string;
  invoiceNotes: string;
  /** Days to pay (-1 end of month, -2 end of next month) for customers without their own. */
  invoiceTermDays: number;
  /** Payment terms to pick from. */
  paymentTerms: PaymentTerm[];
  /** Payment modes offered when recording a payment. */
  paymentModes: string[];
  /** Categories offered when recording an expense. */
  expenseCategories: string[];
  /** Printed at the bottom of money receipts. */
  receiptNote: string;
  /** How goods go out, offered on delivery challans. */
  deliveryMethods: string[];
  /** Printed above the signatures on delivery challans. */
  deliveryNote: string;
  /** Warranty certificates: months and terms for new ones, products and repairs. */
  warrantyMonths: number;
  warrantyTerms: string;
  repairWarrantyMonths: number;
  repairWarrantyTerms: string;
  /** Printed above the signatures on repair receipts. */
  repairReceiptNote: string;
  /** Blank margins (mm) on "pad" prints. */
  padTopMm: number;
  padBottomMm: number;
  /** Full-page letterhead artwork, or null for the built-in drawing. */
  letterheadUrl: string | null;
};

/** The saved payment terms, or the built-in ones. */
export function paymentTermsFrom(saved: unknown): PaymentTerm[] {
  const list = (Array.isArray(saved) ? saved : []).flatMap((t) =>
    typeof t?.days === "number" && typeof t?.label === "string" && t.label
      ? [{ days: t.days, label: t.label }]
      : [],
  );
  return list.length ? list : defaultPaymentTerms;
}

/** Only the payment terms, for pages that show or pick one. */
export const getPaymentTerms = async () =>
  paymentTermsFrom(
    (
      await prisma.siteSettings.findUnique({
        where: { id: 1 },
        select: { paymentTermOptions: true },
      })
    )?.paymentTermOptions,
  );

const emailList = (text: string | undefined) =>
  (text ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

export function salesFromRow(row: SettingsRow | null): SalesSettings {
  return {
    alertEmails: emailList(row?.alertEmails),
    reminderEmails: emailList(row?.reminderEmails),
    reminderDays: row?.reminderDays ?? 4,
    quoteValidDays: row?.quoteValidDays ?? 15,
    quoteTerms: row?.quoteTerms ?? "",
    quoteClosing: row?.quoteClosing ?? "",
    quoteNotes: row?.quoteNotes ?? "",
    quoteVatPercent: row?.quoteVatPercent ?? 0,
    quoteAitPercent: row?.quoteAitPercent ?? 0,
    quoteChoices: {
      delivery: {
        options: lines(row?.quoteDeliveryOptions),
        preset: row?.quoteDeliveryDefault ?? "",
      },
      warranty: {
        options: lines(row?.quoteWarrantyOptions),
        preset: row?.quoteWarrantyDefault ?? "",
      },
      payment: {
        options: lines(row?.quotePaymentOptions),
        preset: row?.quotePaymentDefault ?? "",
      },
    },
    invoiceTerms: row?.invoiceTerms ?? "",
    invoiceNotes: row?.invoiceNotes ?? "",
    invoiceTermDays: row?.invoiceTermDays ?? 0,
    paymentTerms: paymentTermsFrom(row?.paymentTermOptions),
    paymentModes: lines(row?.paymentModes).length
      ? lines(row?.paymentModes)
      : ["Cash", "Cheque", "Bank transfer", "bKash", "Nagad", "Card"],
    expenseCategories: lines(row?.expenseCategories).length
      ? lines(row?.expenseCategories)
      : defaultExpenseCategories,
    receiptNote: row?.receiptNote ?? "",
    deliveryMethods: lines(row?.deliveryMethods).length
      ? lines(row?.deliveryMethods)
      : ["Own vehicle", "Courier", "Transport agency", "Customer pickup"],
    deliveryNote: row?.deliveryNote ?? "",
    warrantyMonths: row?.warrantyMonths ?? 12,
    warrantyTerms: row?.warrantyTerms || DEFAULT_WARRANTY_TERMS,
    repairWarrantyMonths: row?.repairWarrantyMonths ?? MAX_REPAIR_MONTHS,
    repairWarrantyTerms: row?.repairWarrantyTerms || DEFAULT_REPAIR_TERMS,
    repairReceiptNote: row?.repairReceiptNote || DEFAULT_RECEIPT_NOTE,
    padTopMm: row?.padTopMm ?? 45,
    padBottomMm: row?.padBottomMm ?? 25,
    letterheadUrl: row?.letterheadUrl ?? null,
  };
}

/** Read fresh: alerts and quotation defaults must follow a save immediately. */
export async function getSalesSettings(): Promise<SalesSettings> {
  const row = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  return salesFromRow(row);
}

/** Every network's link ("" when not set). */
export function socialFromRow(row: SettingsRow | null) {
  const saved = asRecord(row?.socialLinks);
  return Object.fromEntries(
    socialNetworks.map((n) => [
      n.key,
      typeof saved[n.key] === "string" ? String(saved[n.key]) : "",
    ]),
  ) as Record<SocialKey, string>;
}

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.settings);

  return siteFromRow(
    await prisma.siteSettings.findUnique({ where: { id: 1 } }),
  );
}

/** The part of the settings every page of the website shows. */
export function siteFromRow(row: SettingsRow | null): SiteSettings {
  if (!row)
    return {
      contact: defaultContact,
      company: defaultCompany,
      delivery: defaultDelivery,
      social: [],
    };

  const social = socialFromRow(row);
  return {
    contact: {
      phone: telNumber(row.phone),
      phoneDisplay: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      address: row.address,
      hours: row.hours,
    },
    company: companyFromRow(row),
    delivery: deliveryFromRow(row),
    social: socialNetworks.flatMap((n) =>
      social[n.key] ? [{ ...n, href: social[n.key] }] : [],
    ),
  };
}

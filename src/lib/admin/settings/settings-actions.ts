// src/lib/admin/settings/settings-actions.ts
// Saves /admin/settings: contact details, company facts, delivery charges, social links,
// quotation defaults and alert addresses.
// Admins only. Saving refreshes every storefront page that shows these values.
"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { deliveryAreas } from "@/config/commerce";
import { socialNetworks } from "@/config/site";
import { requireAdmin } from "@/lib/auth/session";
import { label } from "@/lib/catalog/labels";
import { parsePairs } from "@/lib/content/pairs";
import { TO_FIX } from "@/lib/forms/to-fix";
import {
  createUploadTicket,
  destroyImage,
  publicIdFromUrl,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { siteFromRow } from "@/lib/settings";
import { MAX_PRODUCT_MONTHS, MAX_REPAIR_MONTHS } from "@/lib/warranty/warranty";

export type SettingsFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Saved at (ISO), so the form can say "Saved". */
  savedAt?: string;
};

const text = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, `Keep it under ${max} characters`);

const taka = z
  .string()
  .trim()
  .regex(/^\d{1,6}$/, "Enter an amount in taka, e.g. 120")
  .transform(Number);

const link = z
  .string()
  .trim()
  .max(300, "This link is too long")
  .refine(
    (v) => !v || /^https:\/\/\S+$/.test(v),
    "Use the full link, starting with https://",
  );

/** Prefix, next number and digits for one kind of document (quotePrefix, quoteNext, …). */
const counterFields = <P extends string>(p: P) =>
  ({
    [`${p}Prefix`]: z
      .string()
      .trim()
      .regex(
        /^[A-Za-z0-9/_-]{0,12}$/,
        "Letters, numbers, - / _ only, up to 12",
      ),
    [`${p}Next`]: z
      .string()
      .trim()
      .regex(/^\d{1,9}$/, "Enter a whole number, e.g. 11025")
      .transform(Number)
      .refine((n) => n >= 1, "Starts at 1 or more"),
    [`${p}Digits`]: z
      .string()
      .trim()
      .regex(/^\d{1,2}$/, "Enter how many digits, e.g. 7")
      .transform(Number)
      .refine((n) => n >= 1 && n <= 10, "Between 1 and 10 digits"),
  }) as Record<`${P}Prefix`, z.ZodType<string, string>> &
    Record<`${P}Next` | `${P}Digits`, z.ZodType<number, string>>;

/** A default VAT / AIT percentage: empty = 0, up to 2 decimals. */
const settingPercent = z
  .string()
  .trim()
  .regex(/^\d{0,2}(\.\d{1,2})?$/, "Enter a percentage, e.g. 7.5")
  .transform((v) => (v ? Number(v) : 0))
  .refine((n) => n <= 50, "Up to 50%");

/** Ready-made choices, one per line: tidied, without repeats. */
const choiceList = z
  .string()
  .max(3000, "Keep the list under 3,000 characters")
  .transform((v) =>
    [
      ...new Set(
        v
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean),
      ),
    ].join("\n"),
  )
  .refine(
    (v) => v.split("\n").every((l) => l.length <= 160),
    "Keep each choice under 160 characters",
  );

const choicePreset = z.string().trim().max(160, "Keep it under 160 characters");

/** Blank margin for pad prints, in mm. */
const mm = z
  .string()
  .trim()
  .regex(/^\d{1,3}$/, "Enter millimetres, e.g. 45")
  .transform(Number)
  .refine((n) => n >= 5 && n <= 120, "Between 5 and 120 mm");

/** Email addresses, one per line or separated by commas. */
const emailList = z
  .string()
  .max(1000, "Too many addresses")
  .transform((v) =>
    v
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  )
  .refine(
    (list) => list.every((e) => z.email().safeParse(e).success),
    "One of these isn't a valid email address",
  )
  .refine((list) => list.length <= 10, "Up to 10 addresses");

const monthsField = (max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, "Enter a number of months")
    .transform(Number)
    .refine((n) => n >= 1 && n <= max, `Between 1 and ${max} months`);

const schema = z.object({
  phone: text(30, "Enter the phone number").refine(
    (v) => /^\+?[\d\s()-]{7,}$/.test(v) && v.replace(/\D/g, "").length >= 8,
    "Use digits, spaces and dashes, e.g. +880 1335-487308",
  ),
  whatsapp: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .refine(
      (v) => v.length >= 10 && v.length <= 15,
      "Enter the WhatsApp number with the country code, e.g. 8801335487308",
    ),
  email: z.email("Enter a valid email address").trim().toLowerCase().max(120),
  address: text(160, "Enter the address"),
  hours: text(80, "Enter the opening hours"),
  legalName: z.string().trim().max(120, "Keep it under 120 characters"),
  foundedYear: z
    .string()
    .trim()
    .regex(/^(\d{4})?$/, "Enter a year, e.g. 2015, or leave it empty")
    .refine(
      (v) => !v || (Number(v) >= 1900 && Number(v) <= new Date().getFullYear()),
      "Enter a year between 1900 and this year",
    ),
  tradeLicence: z.string().trim().max(80, "Keep it under 80 characters"),
  mapUrl: link,
  aboutStats: z.string().max(10_000).default("[]"),
  aboutValues: z.string().max(20_000).default("[]"),
  alertEmails: emailList,
  reminderEmails: emailList,
  reminderDays: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, "Enter a number of days, e.g. 4")
    .transform(Number)
    .refine((n) => n >= 1 && n <= 60, "Between 1 and 60 days"),
  quoteValidDays: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, "Enter a number of days, e.g. 15")
    .transform(Number)
    .refine((n) => n >= 1 && n <= 365, "Between 1 and 365 days"),
  quoteTerms: z.string().trim().max(5000, "Keep it under 5,000 characters"),
  quoteClosing: z.string().trim().max(600, "Keep it under 600 characters"),
  quoteNotes: z.string().trim().max(1500, "Keep it under 1,500 characters"),
  quoteVatPercent: settingPercent,
  quoteAitPercent: settingPercent,
  quoteDeliveryOptions: choiceList,
  quoteDeliveryDefault: choicePreset,
  quoteWarrantyOptions: choiceList,
  quoteWarrantyDefault: choicePreset,
  quotePaymentOptions: choiceList,
  quotePaymentDefault: choicePreset,
  padTopMm: mm,
  padBottomMm: mm,
  ...counterFields("quote"),
  ...counterFields("invoice"),
  ...counterFields("payment"),
  ...counterFields("delivery"),
  ...counterFields("purchase"),
  ...counterFields("supplierPayment"),
  ...counterFields("expense"),
  ...counterFields("creditNote"),
  ...counterFields("supplierCredit"),
  ...counterFields("refund"),
  ...counterFields("supplierRefund"),
  ...counterFields("warranty"),
  ...counterFields("repairWarranty"),
  ...counterFields("repairJob"),
  repairReceiptNote: z.string().trim().max(600, "Keep it under 600 characters"),
  warrantyMonths: monthsField(MAX_PRODUCT_MONTHS),
  warrantyTerms: z.string().trim().max(5000, "Keep it under 5,000 characters"),
  repairWarrantyMonths: monthsField(MAX_REPAIR_MONTHS),
  repairWarrantyTerms: z
    .string()
    .trim()
    .max(5000, "Keep it under 5,000 characters"),
  invoiceTerms: z.string().trim().max(5000, "Keep it under 5,000 characters"),
  invoiceNotes: z.string().trim().max(1500, "Keep it under 1,500 characters"),
  invoiceTermDays: z
    .string()
    .regex(/^-?\d{1,3}$/, "Pick the payment terms")
    .transform(Number)
    .refine((n) => n >= -2 && n <= 365, "Pick the payment terms"),
  paymentTermOptions: z
    .string()
    .max(5000)
    .transform((v) => {
      try {
        return JSON.parse(v) as unknown;
      } catch {
        return null;
      }
    })
    .pipe(
      z
        .array(
          z.object({
            days: z
              .number("Give every choice a number of days")
              .int()
              .min(-2, "Between 0 and 365 days")
              .max(365, "Between 0 and 365 days"),
            label: z
              .string()
              .trim()
              .min(1, "Give every choice a text")
              .max(40, "Keep each text under 40 characters"),
          }),
          "The list couldn't be read. Try again.",
        )
        .min(1, "Keep at least one choice")
        .max(20, "Up to 20 choices")
        .refine(
          (list) => new Set(list.map((t) => t.days)).size === list.length,
          "Two choices are due at the same time. Change or remove one.",
        ),
    ),
  paymentModes: choiceList,
  expenseCategories: choiceList,
  receiptNote: z.string().trim().max(600, "Keep it under 600 characters"),
  deliveryMethods: choiceList,
  deliveryNote: z.string().trim().max(600, "Keep it under 600 characters"),
  freeDeliveryFrom: z
    .string()
    .trim()
    .regex(/^\d{0,7}$/, "Enter an amount in taka, or leave it empty")
    .transform((v) => (v ? Number(v) : null)),
});

/** One fee and delivery time per area, one link per network (fee_dhaka-city, …). */
const perArea = z.object(
  Object.fromEntries(
    deliveryAreas.flatMap((a) => [
      [`fee_${a.id}`, taka],
      [`eta_${a.id}`, text(40, "Enter the delivery time")],
    ]),
  ),
);
const perNetwork = z.object(
  Object.fromEntries(socialNetworks.map((n) => [`social_${n.key}`, link])),
);

export async function saveSettings(
  _prev: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const me = await requireAdmin();
  const raw = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, String(v)]),
  );
  const parsed = schema.safeParse(raw);
  const areas = perArea.safeParse(raw);
  const networks = perNetwork.safeParse(raw);
  if (!parsed.success || !areas.success || !networks.success) {
    const fieldErrors: Record<string, string> = {};
    for (const result of [parsed, areas, networks])
      for (const issue of result.error?.issues ?? [])
        fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { error: TO_FIX, fieldErrors };
  }
  const v = parsed.data;
  const stats = parsePairs(v.aboutStats, { max: 6, title: 20, body: 60 });
  const values = parsePairs(v.aboutValues, { max: 8, title: 80, body: 300 });
  if (!stats || !values)
    return { error: "The About page lists couldn't be read. Try again." };
  if (stats.some((s) => !s.title || !s.body))
    return {
      error: TO_FIX,
      fieldErrors: { aboutStats: "Give every figure a number and a label" },
    };
  if (values.some((s) => !s.title))
    return {
      error: TO_FIX,
      fieldErrors: { aboutValues: "Give every card a title, or remove it" },
    };
  const zone = areas.data as Record<string, string | number>;
  const social = networks.data as Record<string, string>;

  const data = {
    phone: v.phone,
    whatsapp: v.whatsapp,
    email: v.email,
    address: v.address,
    hours: v.hours,
    legalName: v.legalName,
    foundedYear: v.foundedYear,
    tradeLicence: v.tradeLicence,
    mapUrl: v.mapUrl,
    aboutStats: stats,
    aboutValues: values,
    freeDeliveryFrom: v.freeDeliveryFrom,
    alertEmails: [...new Set(v.alertEmails)].join("\n"),
    reminderEmails: [...new Set(v.reminderEmails)].join("\n"),
    reminderDays: v.reminderDays,
    quoteValidDays: v.quoteValidDays,
    quoteTerms: v.quoteTerms,
    quoteClosing: v.quoteClosing,
    quoteNotes: v.quoteNotes,
    quoteVatPercent: v.quoteVatPercent,
    quoteAitPercent: v.quoteAitPercent,
    quoteDeliveryOptions: v.quoteDeliveryOptions,
    quoteDeliveryDefault: v.quoteDeliveryDefault,
    quoteWarrantyOptions: v.quoteWarrantyOptions,
    quoteWarrantyDefault: v.quoteWarrantyDefault,
    quotePaymentOptions: v.quotePaymentOptions,
    quotePaymentDefault: v.quotePaymentDefault,
    invoiceTerms: v.invoiceTerms,
    invoiceNotes: v.invoiceNotes,
    invoiceTermDays: v.invoiceTermDays,
    paymentTermOptions: v.paymentTermOptions,
    paymentModes: v.paymentModes,
    expenseCategories: v.expenseCategories,
    receiptNote: v.receiptNote,
    deliveryMethods: v.deliveryMethods,
    deliveryNote: v.deliveryNote,
    warrantyMonths: v.warrantyMonths,
    warrantyTerms: v.warrantyTerms,
    repairWarrantyMonths: v.repairWarrantyMonths,
    repairWarrantyTerms: v.repairWarrantyTerms,
    repairReceiptNote: v.repairReceiptNote,
    padTopMm: v.padTopMm,
    padBottomMm: v.padBottomMm,
    deliveryZones: deliveryAreas.map((a) => ({
      id: a.id,
      fee: Number(zone[`fee_${a.id}`]),
      eta: String(zone[`eta_${a.id}`]),
    })),
    socialLinks: Object.fromEntries(
      socialNetworks.map((n) => [n.key, social[`social_${n.key}`] ?? ""]),
    ),
    updatedById: me.id,
  };
  // A lower next number could hand out one that's already used. Only the ones changed on the
  // page: the others may have moved on since it was opened.
  const counters = [
    {
      key: "quotation" as const,
      field: "quote",
      prefix: v.quotePrefix,
      next: v.quoteNext,
      digits: v.quoteDigits,
      used: (prefix: string) =>
        prisma.quotation.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "invoice" as const,
      field: "invoice",
      prefix: v.invoicePrefix,
      next: v.invoiceNext,
      digits: v.invoiceDigits,
      used: (prefix: string) =>
        prisma.invoice.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "payment" as const,
      field: "payment",
      prefix: v.paymentPrefix,
      next: v.paymentNext,
      digits: v.paymentDigits,
      used: (prefix: string) =>
        prisma.paymentReceived.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "delivery" as const,
      field: "delivery",
      prefix: v.deliveryPrefix,
      next: v.deliveryNext,
      digits: v.deliveryDigits,
      used: (prefix: string) =>
        prisma.delivery.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "purchase" as const,
      field: "purchase",
      prefix: v.purchasePrefix,
      next: v.purchaseNext,
      digits: v.purchaseDigits,
      used: (prefix: string) =>
        prisma.purchase.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "supplierPayment" as const,
      field: "supplierPayment",
      prefix: v.supplierPaymentPrefix,
      next: v.supplierPaymentNext,
      digits: v.supplierPaymentDigits,
      used: (prefix: string) =>
        prisma.supplierPayment.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "expense" as const,
      field: "expense",
      prefix: v.expensePrefix,
      next: v.expenseNext,
      digits: v.expenseDigits,
      used: (prefix: string) =>
        prisma.expense.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "creditNote" as const,
      field: "creditNote",
      prefix: v.creditNotePrefix,
      next: v.creditNoteNext,
      digits: v.creditNoteDigits,
      used: (prefix: string) =>
        prisma.creditNote.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "supplierCredit" as const,
      field: "supplierCredit",
      prefix: v.supplierCreditPrefix,
      next: v.supplierCreditNext,
      digits: v.supplierCreditDigits,
      used: (prefix: string) =>
        prisma.creditNote.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "refund" as const,
      field: "refund",
      prefix: v.refundPrefix,
      next: v.refundNext,
      digits: v.refundDigits,
      used: (prefix: string) =>
        prisma.refund.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "supplierRefund" as const,
      field: "supplierRefund",
      prefix: v.supplierRefundPrefix,
      next: v.supplierRefundNext,
      digits: v.supplierRefundDigits,
      used: (prefix: string) =>
        prisma.refund.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "warranty" as const,
      field: "warranty",
      prefix: v.warrantyPrefix,
      next: v.warrantyNext,
      digits: v.warrantyDigits,
      used: (prefix: string) =>
        prisma.warrantyCertificate.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "repairWarranty" as const,
      field: "repairWarranty",
      prefix: v.repairWarrantyPrefix,
      next: v.repairWarrantyNext,
      digits: v.repairWarrantyDigits,
      used: (prefix: string) =>
        prisma.warrantyCertificate.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
    {
      key: "repairJob" as const,
      field: "repairJob",
      prefix: v.repairJobPrefix,
      next: v.repairJobNext,
      digits: v.repairJobDigits,
      used: (prefix: string) =>
        prisma.repairJob.findMany({
          where: { number: { startsWith: prefix } },
          select: { number: true },
        }),
    },
  ].filter((c) => raw[`${c.field}Was`] !== `${c.prefix}|${c.next}|${c.digits}`);
  for (const c of counters) {
    const used = (await c.used(c.prefix))
      .map((r) => r.number.slice(c.prefix.length))
      .filter((n) => /^\d+$/.test(n))
      .map(Number);
    if (used.length && c.next <= Math.max(...used))
      return {
        error: TO_FIX,
        fieldErrors: {
          [`${c.field}Next`]: `${c.prefix}${String(Math.max(...used)).padStart(c.digits, "0")} is already used: start after it`,
        },
      };
  }

  const before = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  const [after] = await prisma.$transaction([
    prisma.siteSettings.upsert({
      where: { id: 1 },
      create: { id: 1, ...data },
      update: data,
    }),
    ...counters.map((c) => {
      const counter = { prefix: c.prefix, next: c.next, digits: c.digits };
      return prisma.documentCounter.upsert({
        where: { key: c.key },
        create: { key: c.key, ...counter },
        update: counter,
      });
    }),
  ]);

  // Every page of the website shows these, so only when that part changed: not for new
  // invoice terms or numbers
  const site = (row: typeof after | null) => JSON.stringify(siteFromRow(row));
  if (site(before) !== site(after)) updateTag(label.settings);
  refresh();
  return { ok: true, savedAt: new Date().toISOString() };
}

/* ------------------------------------------------------------ letterhead */

/** A signed upload for the letterhead artwork (admins only). */
export async function getLetterheadTicket(): Promise<
  UploadTicket | { error: string }
> {
  await requireAdmin();
  return (
    createUploadTicket({
      folder: UPLOAD_FOLDERS.site,
      name: "letterhead",
      tags: ["letterhead"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Saves (or clears) the letterhead artwork; the old file is deleted. */
export async function setLetterhead(
  url: string | null,
): Promise<{ ok?: boolean; error?: string }> {
  const me = await requireAdmin();
  if (url && !publicIdFromUrl(url, UPLOAD_FOLDERS.site))
    return { error: "Upload the image here instead of linking to it." };
  const before = await prisma.siteSettings.findUnique({
    where: { id: 1 },
    select: { letterheadUrl: true },
  });
  if (!before) return { error: "Save the settings page once first." };
  await prisma.siteSettings.update({
    where: { id: 1 },
    data: { letterheadUrl: url, updatedById: me.id },
  });
  const old = before.letterheadUrl;
  const oldId =
    old && old !== url ? publicIdFromUrl(old, UPLOAD_FOLDERS.site) : null;
  if (oldId) await destroyImage(oldId);
  refresh();
  return { ok: true };
}

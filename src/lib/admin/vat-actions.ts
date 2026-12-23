// src/lib/admin/vat-actions.ts
// Issues Mushak 6.3 and 6.7, cancels them (admins), and saves the BIN details (admins).
"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";
import { formatDay } from "@/lib/quotations/dates";
import {
  BUYER_BIN_FROM,
  fiscalYearOf,
  readBin,
  vatLines,
  vatNumber,
  vatTotals,
} from "@/lib/vat/forms";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { activeForm, vatCounterKey, vatSource } from "./vat";

const idSchema = z.string().uuid();
const TX = { maxWait: 10_000, timeout: 20_000 };

const issueSchema = z.object({
  kind: z.enum(["INVOICE", "CREDIT"]),
  sourceId: z.string().uuid(),
  date: dayField("Pick the date"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter the time"),
  /** Only asked when the invoice adds no VAT of its own. */
  rate: z.coerce.number().min(0).max(50).nullable(),
  buyerName: z.string().trim().min(2, "Enter the buyer's name").max(160),
  buyerBin: z
    .string()
    .trim()
    .refine((v) => !v || readBin(v), "A BIN has 13 digits"),
  buyerAddress: optionalText(300),
  destination: optionalText(300),
  vehicle: optionalText(120),
  signerName: z.string().trim().min(2, "Enter who signs it").max(120),
  signerDesignation: optionalText(120),
});

/** Something the form can fix; thrown so the transaction is undone. */
class VatProblem extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

export async function issueVatForm(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, issueSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const fail = (field: string, message: string): DocSaveState => ({
    error: "Please fix the highlighted fields.",
    fieldErrors: { [field]: message },
  });
  const issuedAt = new Date(`${v.date}T${v.time}:00+06:00`);
  if (issuedAt.getTime() > Date.now() + 60_000)
    return fail("date", "Can't be in the future");
  const seller = await prisma.siteSettings.findUnique({
    where: { id: 1 },
    select: { vatName: true, vatBin: true, vatAddress: true },
  });
  if (!seller?.vatName || !seller.vatBin || !seller.vatAddress)
    return {
      error: "An admin has to enter your BIN details on the VAT page first.",
    };

  const invoice = v.kind === "INVOICE";
  const fiscalYear = fiscalYearOf(v.date);
  const key = vatCounterKey(v.kind, fiscalYear);
  let saved: { id: string; number: string; invoiceId: string } | null = null;
  for (let attempt = 0; attempt < 3 && !saved; attempt++) {
    try {
      saved = await prisma.$transaction(async (tx) => {
        await (invoice
          ? tx.$queryRaw`SELECT id FROM invoices WHERE id = ${v.sourceId} FOR UPDATE`
          : tx.$queryRaw`SELECT id FROM credit_notes WHERE id = ${v.sourceId} FOR UPDATE`);
        const s = await vatSource(v.kind, v.sourceId, tx);
        if (!s) throw new VatProblem("form", "It no longer exists.");
        if (s.problem) throw new VatProblem("form", s.problem);
        if (v.date < s.day)
          throw new VatProblem(
            "date",
            `Can't be before ${formatDay(s.day)}, the date on ${s.number}`,
          );
        const own = s.invoice.vatAmount > 0;
        if (!s.form && !own && v.rate === null)
          throw new VatProblem("rate", "Say whether the prices include VAT");
        const rate = s.form
          ? s.form.vatPercent
          : own
            ? s.invoice.vatPercent
            : (v.rate ?? 0);
        const included = s.form ? s.form.included : !own && rate > 0;
        const lines = vatLines(s.input, rate, included);
        const t = vatTotals(lines);
        if (invoice && t.total > BUYER_BIN_FROM && !v.buyerAddress)
          throw new VatProblem(
            "buyerAddress",
            "Needed on sales above 25,000 taka",
          );
        const counter = await tx.documentCounter.upsert({
          where: { key },
          create: { key, prefix: "", next: 2, digits: 4 },
          update: { next: { increment: 1 } },
        });
        const serial = counter.next - 1;
        const form = await tx.vatForm.create({
          select: { id: true },
          data: {
            kind: v.kind,
            fiscalYear,
            serial,
            issuedAt,
            invoiceId: invoice ? v.sourceId : null,
            creditNoteId: invoice ? null : v.sourceId,
            againstId: s.form?.id ?? null,
            sellerName: seller.vatName,
            sellerBin: seller.vatBin,
            sellerAddress: seller.vatAddress,
            buyerName: v.buyerName,
            buyerBin: readBin(v.buyerBin),
            buyerAddress: v.buyerAddress ?? null,
            destination: v.destination ?? null,
            vehicle: v.vehicle ?? null,
            reason: s.reason,
            signerName: v.signerName,
            signerDesignation: v.signerDesignation ?? null,
            vatPercent: rate,
            included,
            lines,
            value: t.value,
            vatAmount: t.vat,
            createdById: staff.id,
          },
        });
        if (invoice && included)
          await tx.invoice.update({
            where: { id: v.sourceId },
            data: { vatIncluded: t.vat },
          });
        return {
          id: form.id,
          number: vatNumber({ serial, fiscalYear }),
          invoiceId: s.invoice.id,
        };
      }, TX);
    } catch (e) {
      if (e instanceof VatProblem)
        return e.field === "form"
          ? { error: e.message }
          : fail(e.field, e.message);
      if (!isUniqueClash(e)) throw e;
      // The number was used already: step over it
      await prisma.documentCounter.updateMany({
        where: { key },
        data: { next: { increment: 1 } },
      });
    }
  }
  if (!saved) return { error: "Couldn't take a number. Try again." };
  await logActivity(
    invoice ? "INVOICE" : "CREDIT_NOTE",
    v.sourceId,
    staff.id,
    "vat",
    `Mushak ${invoice ? "6.3" : "6.7"} number ${saved.number} issued`,
  );
  redirect(`/admin/vat/${saved.id}?saved=1`);
}

/** Admins only. The number stays used; the invoice can be changed or issued again. */
export async function cancelVatForm(
  id: string,
  reason: string,
): Promise<AdminActionState> {
  const staff = await requireAdmin();
  const why = reason.trim().slice(0, 200);
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  if (why.length < 3) return { error: "Say why it's cancelled." };
  const f = await prisma.vatForm.findUnique({
    where: { id },
    include: { corrections: { where: activeForm, select: { id: true } } },
  });
  if (!f) return { error: "This form no longer exists." };
  if (f.cancelledAt) return { ok: true };
  if (f.corrections.length)
    return { error: "A Mushak 6.7 corrects this one. Cancel that first." };
  await prisma.$transaction([
    prisma.vatForm.update({
      where: { id },
      data: { cancelledAt: new Date(), cancelReason: why },
    }),
    prisma.invoice.updateMany({
      where: { id: f.invoiceId ?? "" },
      data: { vatIncluded: 0 },
    }),
  ]);
  const source = f.invoiceId ?? f.creditNoteId;
  if (source)
    await logActivity(
      f.invoiceId ? "INVOICE" : "CREDIT_NOTE",
      source,
      staff.id,
      "vat",
      `Mushak ${f.kind === "INVOICE" ? "6.3" : "6.7"} number ${vatNumber(f)} cancelled: ${why}`,
    );
  refresh();
  return { ok: true };
}

const settingsSchema = z.object({
  name: z.string().trim().min(2, "As on the BIN certificate").max(160),
  bin: z.string().refine((v) => readBin(v), "A BIN has 13 digits"),
  address: z.string().trim().min(5, "Enter the address").max(300),
  nextInvoice: z.coerce.number().int().min(1, "From 1").max(999_999),
  nextCredit: z.coerce.number().int().min(1, "From 1").max(999_999),
});

export async function saveVatSettings(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  await requireAdmin();
  const parsed = parsePayload(formData, settingsSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const fiscalYear = fiscalYearOf(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(
      new Date(),
    ),
  );
  const series = [
    { kind: "INVOICE" as const, field: "nextInvoice", next: v.nextInvoice },
    { kind: "CREDIT" as const, field: "nextCredit", next: v.nextCredit },
  ];
  for (const s of series) {
    const last = await prisma.vatForm.aggregate({
      where: { kind: s.kind, fiscalYear },
      _max: { serial: true },
    });
    if (s.next <= (last._max.serial ?? 0))
      return {
        error: "Please fix the highlighted fields.",
        fieldErrors: { [s.field]: `${last._max.serial} is used already` },
      };
  }
  const exists = await prisma.siteSettings.updateMany({
    where: { id: 1 },
    data: {
      vatName: v.name,
      vatBin: readBin(v.bin) ?? "",
      vatAddress: v.address,
    },
  });
  if (!exists.count)
    return { error: "Save the general Settings page once first." };
  for (const s of series) {
    const key = vatCounterKey(s.kind, fiscalYear);
    await prisma.documentCounter.upsert({
      where: { key },
      create: { key, prefix: "", next: s.next, digits: 4 },
      update: { next: s.next },
    });
  }
  refresh();
  return { ok: true };
}

// src/lib/admin/warranty-actions.ts
// Warranty certificates. Product ones are made from a delivery challan, for the serial numbers
// on it; repair ones are filled in by hand, for 6 months at most. A certificate always has a
// serial number. Staff make, correct and void them; only admins delete.
"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { linkCustomer } from "@/lib/customers";
import { serialList } from "@/lib/deliveries/form";
import { optionalText, phoneField } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import { getSalesSettings } from "@/lib/settings";
import {
  MAX_SERIAL,
  repeatedSerial,
  serialKey,
  serialKeys,
} from "@/lib/stock/stock";
import { plural } from "@/lib/todo/todo";
import {
  MAX_PRODUCT_MONTHS,
  MAX_REPAIR_MONTHS,
  maxMonths,
  warrantyEnd,
} from "@/lib/warranty/warranty";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import {
  activeSigner,
  type DocSaveState,
  dayField,
  parsePayload,
} from "./document-input";
import { nextDocumentNumber, withNumber } from "./numbering";
import { repairToCertify } from "./repairs";
import { TX } from "./turns";
import { deliveryToIssue, uncovered } from "./warranties";

const idSchema = z.string().uuid();
const date = (d: string) => new Date(`${d}T00:00:00Z`);

class WarrantyProblem extends Error {}

/* ------------------------------------------------------- from a challan */

const issueSchema = z.object({
  deliveryId: z.string().uuid(),
  startDate: dayField("Pick the first day of the warranty"),
  /** A certificate for every serial number, or one per product. */
  separate: z.boolean(),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        months: z
          .number()
          .int()
          .min(1, "Enter how many months")
          .max(MAX_PRODUCT_MONTHS, `Up to ${MAX_PRODUCT_MONTHS} months`),
      }),
    )
    .min(1, "Pick at least one product")
    .max(200),
});

/** For the picked challan lines: all serial numbers that have no certificate yet. */
export async function issueWarranties(
  input: z.input<typeof issueSchema>,
): Promise<AdminActionState> {
  const staff = await requireStaff();
  const parsed = issueSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const v = parsed.data;
  const months = new Map(v.lines.map((l) => [l.itemId, l.months]));
  const { warrantyTerms } = await getSalesSettings();

  let made: { id: string; number: string }[];
  try {
    made = await withNumber("warranty", () =>
      prisma.$transaction(async (tx) => {
        // Two people pressing the button together don't make them twice
        await tx.$queryRaw`SELECT id FROM deliveries WHERE id = ${v.deliveryId} FOR UPDATE`;
        const d = await deliveryToIssue(tx, v.deliveryId);
        if (!d) throw new WarrantyProblem("This challan no longer exists.");
        if (d.status === "CANCELLED")
          throw new WarrantyProblem("This challan is cancelled.");
        const wanted = uncovered(d).flatMap(({ item, serials }) => {
          const n = months.get(item.id);
          if (!n || !serials.length) return [];
          return (v.separate ? serials.map((s) => [s]) : [serials]).map(
            (list) => ({ item, serials: list, months: n }),
          );
        });
        if (!wanted.length)
          throw new WarrantyProblem(
            "These serial numbers already have a certificate. Reload the page.",
          );
        const out: { id: string; number: string }[] = [];
        for (const w of wanted)
          out.push(
            await tx.warrantyCertificate.create({
              select: { id: true, number: true },
              data: {
                number: await nextDocumentNumber("warranty", tx),
                kind: "PRODUCT",
                customerId: d.customerId,
                deliveryId: d.id,
                productId: w.item.productId,
                name: d.name,
                company: d.company,
                phone: d.phone,
                address: d.address,
                productName: w.item.name,
                brand: w.item.brand,
                model: w.item.model,
                serials: w.serials.join("\n"),
                issueDate: date(dhakaToday()),
                startDate: date(v.startDate),
                months: w.months,
                endDate: date(warrantyEnd(v.startDate, w.months)),
                terms: warrantyTerms,
                signedById: staff.id,
                createdById: staff.id,
              },
            }),
          );
        await tx.activity.createMany({
          data: [
            ...out.map((c) => ({
              subjectType: "WARRANTY" as const,
              subjectId: c.id,
              staffId: staff.id,
              action: "created",
              detail: `Made from delivery challan ${d.number}`,
            })),
            {
              subjectType: "DELIVERY" as const,
              subjectId: d.id,
              staffId: staff.id,
              action: "warranty",
              detail: `${plural(out.length, "warranty certificate")} made: ${out[0].number}${out.length > 1 ? ` to ${out[out.length - 1].number}` : ""}`,
            },
          ],
        });
        return out;
      }, TX),
    );
  } catch (e) {
    if (e instanceof WarrantyProblem) return { error: e.message };
    throw e;
  }
  refresh();
  return { ok: made.length > 0 };
}

/* ------------------------------------------------------------- the form */

const saveSchema = z
  .object({
    id: z.string().uuid().nullable(),
    repairJobId: z.string().uuid().nullable(),
    customerId: z.string().uuid().nullable(),
    name: z.string().trim().min(2, "Enter the customer's name").max(120),
    company: optionalText(160),
    phone: phoneField,
    address: optionalText(600),
    productName: z.string().trim().min(2, "Enter what it is").max(200),
    brand: optionalText(80),
    model: optionalText(120),
    serials: z
      .string()
      .max(8000)
      .transform((t) => serialList(t))
      .superRefine((list, ctx) => {
        const problem = !list.length
          ? "Enter the serial number. Without one there's no certificate."
          : list.some((s) => s.length > MAX_SERIAL)
            ? "Put each serial number on its own line"
            : repeatedSerial(list.map(serialKey))
              ? "The same serial number is there twice"
              : null;
        if (problem) ctx.addIssue({ code: "custom", message: problem });
      }),
    issueDate: dayField("Pick the certificate date"),
    startDate: dayField("Pick the first day of the warranty"),
    months: z.number("Enter how many months").int().min(1, "At least 1 month"),
    serviceDate: z.string().max(10),
    jobRef: optionalText(80),
    workDone: optionalText(2000),
    partsReplaced: optionalText(2000),
    terms: z
      .string()
      .trim()
      .min(1, "Enter the terms")
      .max(5000, "Keep it under 5,000 characters"),
    signedById: z.string(),
  })
  .strip();

/** A new repair certificate, or a correction on either kind. */
export async function saveWarranty(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, saveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const fail = (field: string, message: string): DocSaveState => ({
    error: "Please fix the highlighted fields.",
    fieldErrors: { [field]: message },
  });

  const current = v.id
    ? await prisma.warrantyCertificate.findUnique({
        where: { id: v.id },
        select: {
          kind: true,
          voidedAt: true,
          customerId: true,
          productId: true,
          delivery: {
            select: {
              number: true,
              warranties: {
                where: { voidedAt: null },
                select: {
                  id: true,
                  number: true,
                  productId: true,
                  serials: true,
                },
              },
              items: { select: { productId: true, serials: true } },
            },
          },
        },
      })
    : null;
  if (v.id && !current) return { error: "This certificate no longer exists." };
  if (current?.voidedAt)
    return { error: "This certificate is void, so it can't be changed." };
  // New ones made here are for repairs; products get theirs from the challan
  const kind = current?.kind ?? "REPAIR";
  if (v.months > maxMonths(kind))
    return fail(
      "months",
      kind === "REPAIR"
        ? `A repair is under warranty for ${MAX_REPAIR_MONTHS} months at most`
        : `Up to ${MAX_PRODUCT_MONTHS} months`,
    );
  if (current?.delivery) {
    const onChallan = new Set(
      current.delivery.items
        .filter((i) => i.productId === current.productId)
        .flatMap((i) => serialKeys(i.serials)),
    );
    const other = v.serials.find((s) => !onChallan.has(serialKey(s)));
    if (other)
      return fail(
        "serials",
        `${other} isn't on challan ${current.delivery.number} for this product`,
      );
  }
  // A serial number has one valid certificate
  for (const w of current?.delivery?.warranties ?? []) {
    if (w.id === v.id || w.productId !== current?.productId) continue;
    const taken = new Set(serialKeys(w.serials));
    const twice = v.serials.find((s) => taken.has(serialKey(s)));
    if (twice) return fail("serials", `${twice} is already on ${w.number}`);
  }
  const repair = kind === "REPAIR";
  if (repair) {
    if (!dayField("").safeParse(v.serviceDate).success)
      return fail("serviceDate", "Pick the day of the repair");
    if (v.startDate < v.serviceDate)
      return fail("startDate", "Can't start before the repair");
    if (!v.workDone) return fail("workDone", "Describe the repair");
  }

  const job =
    !v.id && v.repairJobId ? await repairToCertify(v.repairJobId) : null;
  if (!v.id && v.repairJobId && !job)
    return {
      error:
        "This repair already has a certificate, or isn't finished. Open the repair job to check.",
    };

  const data = {
    customerId: repair
      ? await linkCustomer(
          {
            phone: v.phone,
            name: v.name,
            company: v.company,
            address: v.address,
          },
          v.customerId,
        )
      : (current?.customerId ?? null),
    name: v.name,
    company: v.company ?? null,
    phone: v.phone,
    address: v.address ?? null,
    productName: v.productName,
    brand: v.brand ?? null,
    model: v.model ?? null,
    serials: v.serials.join("\n"),
    issueDate: date(v.issueDate),
    startDate: date(v.startDate),
    months: v.months,
    endDate: date(warrantyEnd(v.startDate, v.months)),
    serviceDate: repair ? date(v.serviceDate) : null,
    jobRef: repair ? (v.jobRef ?? null) : null,
    workDone: repair ? (v.workDone ?? null) : null,
    partsReplaced: repair ? (v.partsReplaced ?? null) : null,
    terms: v.terms,
    signedById: await activeSigner(v.signedById || null),
  };
  const id = v.id
    ? (
        await prisma.warrantyCertificate.update({
          where: { id: v.id },
          data,
          select: { id: true },
        })
      ).id
    : await withNumber("repairWarranty", async () => {
        const number = await nextDocumentNumber("repairWarranty");
        const made = await prisma.warrantyCertificate.create({
          data: {
            ...data,
            number,
            kind,
            repairJobId: job?.id ?? null,
            createdById: staff.id,
          },
          select: { id: true },
        });
        if (job)
          await logActivity(
            "REPAIR",
            job.id,
            staff.id,
            "warranty",
            `Warranty certificate ${number} made, valid until ${formatDay(warrantyEnd(v.startDate, v.months))}`,
          );
        return made.id;
      });
  await logActivity(
    "WARRANTY",
    id,
    staff.id,
    v.id ? "edited" : "created",
    `${v.id ? "Changed" : "Made"}: valid until ${formatDay(warrantyEnd(v.startDate, v.months))}`,
  );
  redirect(`/admin/warranties/${id}?saved=1`);
}

/* ------------------------------------------------------ void and delete */

export async function voidWarranty(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const { count } = await prisma.warrantyCertificate.updateMany({
    where: { id, voidedAt: null },
    data: { voidedAt: new Date() },
  });
  if (count) await logActivity("WARRANTY", id, staff.id, "status", "Void");
  refresh();
  return { ok: true };
}

/** Admins only. */
export async function deleteWarranty(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "WARRANTY", subjectId: id },
    }),
    prisma.warrantyCertificate.deleteMany({ where: { id } }),
  ]);
  redirect("/admin/warranties");
}

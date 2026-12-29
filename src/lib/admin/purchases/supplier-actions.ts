// src/lib/admin/purchases/supplier-actions.ts
// Add, change and find suppliers. Staff add and edit; only admins delete, and only a
// supplier nothing was ever bought from (otherwise switch them off).
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { logActivity } from "@/lib/admin/shared/activity-log";
import {
  type DocSaveState,
  parsePayload,
} from "@/lib/admin/shared/document-input";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { emailField, idSchema, optionalText } from "@/lib/forms/fields";
import { TO_FIX } from "@/lib/forms/to-fix";
import { prisma } from "@/lib/prisma";
import type { SupplierHit } from "@/lib/purchases/form";
import { currencyCodes } from "@/lib/purchases/money";
import {
  supplierHitSelect,
  supplierTextWhere,
  toSupplierHit,
} from "./suppliers";

const supplierSchema = z.object({
  id: z.string().uuid().nullable(),
  name: z
    .string()
    .trim()
    .min(2, "Enter the supplier's name")
    .max(120, "Keep it under 120 characters"),
  kind: z.enum(["LOCAL", "IMPORT"]),
  country: optionalText(60),
  currency: z.string().refine((c) => currencyCodes.includes(c), "Pick one"),
  contacts: z
    .array(
      z.object({
        name: z.string().trim().max(80),
        designation: z.string().trim().max(80),
        phone: z.string().trim().max(40),
        email: z.string().trim().max(120),
      }),
    )
    .max(10)
    // Rows left without a name aren't people yet
    .transform((rows) => rows.filter((r) => r.name)),
  email: emailField,
  phone: optionalText(40),
  website: optionalText(120),
  address: optionalText(400),
  taxId: optionalText(60),
  paymentTermDays: z.coerce.number().int().min(-2).max(365),
  bankDetails: optionalText(600),
  remarks: optionalText(2000),
  isActive: z.boolean(),
});

export type SupplierSaveState = DocSaveState & {
  /** The saved supplier, for the purchase form's "New supplier". */
  supplier?: SupplierHit;
};

/** `stay` in the form keeps the page open (the dialog on a purchase). */
export async function saveSupplier(
  _prev: SupplierSaveState,
  formData: FormData,
): Promise<SupplierSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, supplierSchema);
  if (!("data" in parsed)) return parsed;
  const { id, ...v } = parsed.data;

  const same = await prisma.supplier.findFirst({
    where: {
      name: { equals: v.name, mode: "insensitive" },
      ...(id ? { id: { not: id } } : {}),
    },
    select: { id: true },
  });
  if (same)
    return {
      error: TO_FIX,
      fieldErrors: { name: "There's already a supplier with this name" },
    };

  const data = {
    ...v,
    country: v.country ?? null,
    email: v.email ?? null,
    phone: v.phone ?? null,
    website: v.website ?? null,
    address: v.address ?? null,
    taxId: v.taxId ?? null,
    bankDetails: v.bankDetails ?? null,
    remarks: v.remarks ?? null,
  };
  if (id && !(await prisma.supplier.count({ where: { id } })))
    return { error: "This supplier no longer exists." };
  const saved = id
    ? await prisma.supplier.update({
        where: { id },
        data,
        select: supplierHitSelect,
      })
    : await prisma.supplier.create({ data, select: supplierHitSelect });
  await logActivity(
    "SUPPLIER",
    saved.id,
    staff.id,
    id ? "edited" : "created",
    id ? "Updated the details" : "Added",
  );
  if (formData.get("stay")) return { ok: true, supplier: toSupplierHit(saved) };
  redirect(`/admin/suppliers/${saved.id}?saved=1`);
}

/** The supplier picker; with nothing typed, the ones bought from most recently. */
export async function searchSuppliers(q: string): Promise<SupplierHit[]> {
  await requireStaff();
  const term = q.trim().slice(0, 100);
  if (term.length === 1) return [];
  const rows = await prisma.supplier.findMany({
    where: { isActive: true, ...(term ? supplierTextWhere(term) : {}) },
    orderBy: term ? { name: "asc" } : { updatedAt: "desc" },
    take: 12,
    select: supplierHitSelect,
  });
  return rows.map(toSupplierHit);
}

export async function deleteSupplier(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const s = await prisma.supplier.findUnique({
    where: { id },
    select: { _count: { select: { purchases: true, payments: true } } },
  });
  if (!s) redirect("/admin/suppliers");
  if (s._count.purchases || s._count.payments)
    return {
      error:
        "Purchases or payments are recorded with this supplier. Edit them and switch them off instead.",
    };
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "SUPPLIER", subjectId: id },
    }),
    prisma.supplier.delete({ where: { id } }),
  ]);
  redirect("/admin/suppliers?deleted=1");
}

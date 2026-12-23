// src/lib/admin/supplier-payment-actions.ts
// Record, change and delete payments to suppliers. Staff record and edit; only admins delete.
// Each payment is applied to the supplier's purchases; what's left is an advance with them.
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";
import type { OpenPurchase } from "@/lib/purchases/form";
import {
  currencyCodes,
  formatMoney,
  purchaseDue,
  round2,
  splitTaka,
  TAKA,
} from "@/lib/purchases/money";
import { dayOf } from "@/lib/quotations/dates";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { nextDocumentNumber } from "./numbering";
import { syncPurchases } from "./purchase-costs";

const idSchema = z.string().uuid();
const amount = z.coerce.number().min(0).max(999_999_999).transform(round2);

const saveSchema = z.object({
  id: z.string().uuid().nullable(),
  supplierId: z.string().uuid({ message: "Pick the supplier" }),
  date: dayField("Pick the payment date"),
  currency: z.string().refine((c) => currencyCodes.includes(c), "Pick one"),
  amount: amount.refine((n) => n > 0, "Enter the amount paid"),
  amountTaka: z.coerce.number().min(0).max(1_000_000_000).transform(Math.round),
  mode: z.string().trim().min(1, "Pick how it was paid").max(40),
  accountId: z.string().uuid().nullable(),
  reference: optionalText(80),
  notes: optionalText(1000),
  allocations: z
    .array(z.object({ purchaseId: z.string().uuid(), amount }))
    .max(200),
});

/** Purchases still to be paid, with what this payment already applies to each. */
export async function openPurchasesFor(
  supplierId: string,
  paymentId: string | null = null,
): Promise<OpenPurchase[]> {
  await requireStaff();
  if (!idSchema.safeParse(supplierId).success) return [];
  const rows = await prisma.purchase.findMany({
    where: {
      supplierId,
      OR: [
        {
          status: { in: ["ORDERED", "RECEIVED"] },
          amountPaid: { lt: prisma.purchase.fields.total },
          creditClosed: false,
        },
        ...(paymentId ? [{ allocations: { some: { paymentId } } }] : []),
      ],
    },
    orderBy: [{ orderDate: "asc" }, { number: "asc" }],
    select: {
      id: true,
      number: true,
      orderDate: true,
      billNumber: true,
      dueDate: true,
      currency: true,
      total: true,
      credited: true,
      amountPaid: true,
      allocations: { select: { paymentId: true, amount: true } },
    },
  });
  return rows.map((r) => {
    const applied = Number(
      r.allocations.find((a) => paymentId && a.paymentId === paymentId)
        ?.amount ?? 0,
    );
    return {
      id: r.id,
      number: r.number,
      orderDate: dayOf(r.orderDate),
      billNumber: r.billNumber,
      dueDate: r.dueDate ? dayOf(r.dueDate) : null,
      currency: r.currency,
      total: Number(r.total),
      balance: Math.max(0, round2(purchaseDue(r) + applied)),
      applied,
    };
  });
}

export async function saveSupplierPayment(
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

  const supplier = await prisma.supplier.findUnique({
    where: { id: v.supplierId },
    select: { id: true, name: true },
  });
  if (!supplier) return fail("supplierId", "Pick the supplier");
  const amountTaka = v.currency === TAKA ? Math.round(v.amount) : v.amountTaka;
  if (!amountTaka)
    return fail("amountTaka", "Enter the taka that left your account");

  const current = v.id
    ? await prisma.supplierPayment.findUnique({
        where: { id: v.id },
        select: {
          number: true,
          supplierId: true,
          currency: true,
          amount: true,
          amountTaka: true,
          accountId: true,
          allocations: { select: { purchaseId: true } },
          refunds: { select: { amount: true } },
        },
      })
    : null;
  if (v.id && !current) return { error: "This payment no longer exists." };
  const refunded = round2(
    (current?.refunds ?? []).reduce((n, r) => n + Number(r.amount), 0),
  );
  // The refund was worked out from these
  if (
    current &&
    refunded &&
    (current.supplierId !== supplier.id ||
      current.currency !== v.currency ||
      Number(current.amount) !== v.amount ||
      current.amountTaka !== amountTaka)
  )
    return fail(
      "amount",
      "The supplier paid part of this back, so its supplier and amount can't change. Delete the refund first.",
    );
  if (v.accountId) {
    const account = await prisma.moneyAccount.findUnique({
      where: { id: v.accountId },
      select: { isActive: true },
    });
    if (!account || (!account.isActive && current?.accountId !== v.accountId))
      return fail("accountId", "Pick an account that's switched on");
  }

  // Applied amounts: only to this supplier's open purchases in the same currency
  const parts = v.allocations.filter((a) => a.amount > 0);
  const applied = round2(parts.reduce((n, a) => n + a.amount, 0));
  if (applied > v.amount)
    return fail(
      "allocations",
      "More is applied to purchases than was paid. Lower the amounts or raise the amount paid.",
    );
  if (applied > round2(v.amount - refunded))
    return fail(
      "allocations",
      `The supplier paid ${formatMoney(refunded, v.currency)} of this back, so only ${formatMoney(round2(v.amount - refunded), v.currency)} can be applied.`,
    );
  const open = new Map(
    (await openPurchasesFor(supplier.id, v.id)).map((p) => [p.id, p]),
  );
  for (const a of parts) {
    const p = open.get(a.purchaseId);
    if (!p || p.currency !== v.currency)
      return fail(
        "allocations",
        "One of the purchases can't take this payment any more. Reload the page.",
      );
    if (a.amount > p.balance)
      return fail(
        "allocations",
        `${p.number} only has ${formatMoney(p.balance, p.currency)} left to pay.`,
      );
  }
  const taka = splitTaka(
    parts.map((a) => a.amount),
    { amount: v.amount, amountTaka },
  );
  const allocations = parts.map((a, i) => ({ ...a, amountTaka: taka[i] }));

  const data = {
    supplierId: supplier.id,
    date: new Date(`${v.date}T00:00:00Z`),
    currency: v.currency,
    amount: v.amount,
    amountTaka,
    mode: v.mode,
    accountId: v.accountId,
    reference: v.reference ?? null,
    notes: v.notes ?? null,
  };
  const paid = formatMoney(v.amount, v.currency);

  let id = v.id;
  if (v.id && current) {
    await prisma.$transaction([
      prisma.supplierPaymentAllocation.deleteMany({
        where: { paymentId: v.id },
      }),
      prisma.supplierPayment.update({
        where: { id: v.id },
        data: { ...data, allocations: { create: allocations } },
      }),
    ]);
    await logActivity(
      "SUPPLIER_PAYMENT",
      v.id,
      staff.id,
      "edited",
      "Edited the payment",
    );
  } else {
    let number = "";
    for (let attempt = 0; attempt < 3 && !id; attempt++) {
      try {
        const created = await prisma.supplierPayment.create({
          select: { id: true, number: true },
          data: {
            ...data,
            number: await nextDocumentNumber("supplierPayment"),
            recordedById: staff.id,
            allocations: { create: allocations },
          },
        });
        id = created.id;
        number = created.number;
      } catch (e) {
        if (!isUniqueClash(e)) throw e;
      }
    }
    if (!id) return { error: "Couldn't save the payment. Please try again." };
    await logActivity("SUPPLIER_PAYMENT", id, staff.id, "created", "Recorded");
    await logActivity(
      "SUPPLIER",
      supplier.id,
      staff.id,
      "payment",
      `Paid ${paid} (${number}, ${v.mode})`,
    );
    for (const a of allocations)
      await logActivity(
        "PURCHASE",
        a.purchaseId,
        staff.id,
        "payment",
        `${formatMoney(a.amount, v.currency)} paid (${number}, ${v.mode})`,
      );
  }
  await syncPurchases([
    ...(current?.allocations.map((a) => a.purchaseId) ?? []),
    ...allocations.map((a) => a.purchaseId),
  ]);
  redirect(`/admin/supplier-payments/${id}?saved=1`);
}

/** Admins only. The purchases it paid become unpaid again. */
export async function deleteSupplierPayment(
  id: string,
): Promise<AdminActionState> {
  const staff = await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const p = await prisma.supplierPayment.findUnique({
    where: { id },
    select: {
      number: true,
      allocations: { select: { purchaseId: true } },
      _count: { select: { refunds: true } },
    },
  });
  if (!p) redirect("/admin/supplier-payments");
  if (p._count.refunds)
    return {
      error: "The supplier paid part of this back. Delete the refund first.",
    };
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "SUPPLIER_PAYMENT", subjectId: id },
    }),
    prisma.supplierPayment.delete({ where: { id } }),
  ]);
  const purchaseIds = p.allocations.map((a) => a.purchaseId);
  await syncPurchases(purchaseIds);
  for (const purchaseId of purchaseIds)
    await logActivity(
      "PURCHASE",
      purchaseId,
      staff.id,
      "payment",
      `Payment ${p.number} deleted`,
    );
  redirect("/admin/supplier-payments?deleted=1");
}

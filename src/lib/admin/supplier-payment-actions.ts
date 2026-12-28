// src/lib/admin/supplier-payment-actions.ts
// Record, change and delete payments to suppliers. Staff record and edit; only admins delete.
// Each payment is applied to the supplier's purchases; what's left is an advance with them.
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { optionalText } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import type { OpenPurchase } from "@/lib/purchases/form";
import {
  currencyCodes,
  formatMoney,
  round2,
  splitTaka,
  TAKA,
} from "@/lib/purchases/money";
import type { AdminActionState } from "./actions";
import { logActivities } from "./activity-log";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { nextDocumentNumber, withNumber } from "./numbering";
import { openPurchases } from "./open-bills";
import { syncPurchases } from "./purchase-costs";
import { hold, inTurn, refuse, refuseField } from "./turns";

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
  return openPurchases(supplierId, paymentId);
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

  const amountTaka = v.currency === TAKA ? Math.round(v.amount) : v.amountTaka;
  if (!amountTaka)
    return fail("amountTaka", "Enter the taka that left your account");
  if (v.accountId && !(await usableAccount(v.accountId, v.id)))
    return fail("accountId", "Pick an account that's switched on");
  const parts = v.allocations.filter((a) => a.amount > 0);
  const applied = round2(parts.reduce((n, a) => n + a.amount, 0));
  if (applied > v.amount)
    return fail(
      "allocations",
      "More is applied to purchases than was paid. Lower the amounts or raise the amount paid.",
    );
  const taka = splitTaka(
    parts.map((a) => a.amount),
    { amount: v.amount, amountTaka },
  );
  const allocations = parts.map((a, i) => ({ ...a, amountTaka: taka[i] }));

  const saved = await withNumber("supplierPayment", () =>
    inTurn(async (tx) => {
      const before = v.id
        ? await tx.supplierPayment.findUnique({
            where: { id: v.id },
            select: { supplierId: true },
          })
        : null;
      if (v.id && !before) refuse("This payment no longer exists.");
      // Both suppliers when it moves, always in the same order
      for (const id of [
        ...new Set([v.supplierId, before?.supplierId ?? v.supplierId]),
      ].sort())
        await hold(tx, "supplier", id);
      if (!(await tx.supplier.count({ where: { id: v.supplierId } })))
        refuseField("supplierId", "Pick the supplier");
      const current = v.id
        ? await tx.supplierPayment.findUnique({
            where: { id: v.id },
            select: {
              supplierId: true,
              currency: true,
              amount: true,
              amountTaka: true,
              allocations: { select: { purchaseId: true } },
              refunds: { select: { amount: true } },
            },
          })
        : null;
      const refunded = round2(
        (current?.refunds ?? []).reduce((n, r) => n + Number(r.amount), 0),
      );
      // The refund was worked out from these
      if (
        current &&
        refunded &&
        (current.supplierId !== v.supplierId ||
          current.currency !== v.currency ||
          Number(current.amount) !== v.amount ||
          current.amountTaka !== amountTaka)
      )
        refuseField(
          "amount",
          "The supplier paid part of this back, so its supplier and amount can't change. Delete the refund first.",
        );
      if (applied > round2(v.amount - refunded))
        refuseField(
          "allocations",
          `The supplier paid ${formatMoney(refunded, v.currency)} of this back, so only ${formatMoney(round2(v.amount - refunded), v.currency)} can be applied.`,
        );

      // Only to this supplier's open purchases in the same currency
      const open = new Map(
        (await openPurchases(v.supplierId, v.id, tx)).map((p) => [p.id, p]),
      );
      for (const a of parts) {
        const p = open.get(a.purchaseId);
        if (!p || p.currency !== v.currency)
          return refuseField(
            "allocations",
            "One of the purchases can't take this payment any more. Reload the page.",
          );
        if (a.amount > p.balance)
          refuseField(
            "allocations",
            `${p.number} only has ${formatMoney(p.balance, p.currency)} left to pay.`,
          );
      }

      const data = {
        supplierId: v.supplierId,
        date: new Date(`${v.date}T00:00:00Z`),
        currency: v.currency,
        amount: v.amount,
        amountTaka,
        mode: v.mode,
        accountId: v.accountId,
        reference: v.reference ?? null,
        notes: v.notes ?? null,
        allocations: { create: allocations },
      };
      const select = { id: true, number: true } as const;
      if (v.id)
        await tx.supplierPaymentAllocation.deleteMany({
          where: { paymentId: v.id },
        });
      const row = v.id
        ? await tx.supplierPayment.update({ where: { id: v.id }, data, select })
        : await tx.supplierPayment.create({
            data: {
              ...data,
              number: await nextDocumentNumber("supplierPayment", tx),
              recordedById: staff.id,
            },
            select,
          });
      await syncPurchases(
        [...(current?.allocations ?? []), ...allocations].map(
          (a) => a.purchaseId,
        ),
        tx,
      );
      return row;
    }),
  );
  if ("refused" in saved) return saved.refused;

  const by = { staffId: staff.id };
  const how = `(${saved.number}, ${v.mode})`;
  await logActivities([
    {
      ...by,
      subjectType: "SUPPLIER_PAYMENT",
      subjectId: saved.id,
      action: v.id ? "edited" : "created",
      detail: v.id ? "Edited the payment" : "Recorded",
    },
    ...(v.id
      ? []
      : [
          {
            ...by,
            subjectType: "SUPPLIER" as const,
            subjectId: v.supplierId,
            action: "payment",
            detail: `Paid ${formatMoney(v.amount, v.currency)} ${how}`,
          },
          ...allocations.map((a) => ({
            ...by,
            subjectType: "PURCHASE" as const,
            subjectId: a.purchaseId,
            action: "payment",
            detail: `${formatMoney(a.amount, v.currency)} paid ${how}`,
          })),
        ]),
  ]);
  redirect(`/admin/supplier-payments/${saved.id}?saved=1`);
}

/** Switched on, or the one this payment already had. */
const usableAccount = (accountId: string, paymentId: string | null) =>
  prisma.moneyAccount.count({
    where: {
      id: accountId,
      OR: [
        { isActive: true },
        ...(paymentId
          ? [{ supplierPayments: { some: { id: paymentId } } }]
          : []),
      ],
    },
  });

/** Admins only. The purchases it paid become unpaid again. */
export async function deleteSupplierPayment(
  id: string,
): Promise<AdminActionState> {
  const staff = await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const p = await prisma.supplierPayment.findUnique({
    where: { id },
    select: { number: true, supplierId: true },
  });
  if (!p) redirect("/admin/supplier-payments");
  const done = await inTurn(async (tx) => {
    await hold(tx, "supplier", p.supplierId);
    if (await tx.refundAllocation.count({ where: { supplierPaymentId: id } }))
      refuse("The supplier paid part of this back. Delete the refund first.");
    const paid = await tx.supplierPaymentAllocation.findMany({
      where: { paymentId: id },
      select: { purchaseId: true },
    });
    await tx.activity.deleteMany({
      where: { subjectType: "SUPPLIER_PAYMENT", subjectId: id },
    });
    await tx.supplierPayment.deleteMany({ where: { id } });
    const purchaseIds = paid.map((a) => a.purchaseId);
    await syncPurchases(purchaseIds, tx);
    return { purchaseIds };
  });
  if ("refused" in done) return { error: done.refused.error };
  await logActivities(
    done.purchaseIds.map((subjectId) => ({
      subjectType: "PURCHASE",
      subjectId,
      staffId: staff.id,
      action: "payment",
      detail: `Payment ${p.number} deleted`,
    })),
  );
  redirect("/admin/supplier-payments?deleted=1");
}

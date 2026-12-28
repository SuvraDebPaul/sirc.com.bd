// src/lib/admin/payment-actions.ts
// Record, change and delete payments received. Staff record and edit; only admins delete.
// Each payment is applied to the customer's invoices; what's left is an advance. Invoice
// balances and statuses are recounted after every change.
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { poSelect } from "@/lib/customer-po/po";
import { optionalText } from "@/lib/forms/fields";
import type { OpenInvoice, PoChoice } from "@/lib/payments/form";
import { prisma } from "@/lib/prisma";
import { formatDay } from "@/lib/quotations/dates";
import type { AdminActionState } from "./actions";
import { logActivities } from "./activity-log";
import { syncInvoices } from "./billing";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { nextDocumentNumber, withNumber } from "./numbering";
import { openInvoices } from "./open-bills";
import { hold, inTurn, refuse, refuseField } from "./turns";

const idSchema = z.string().uuid();
const whole = (max: number) => z.coerce.number().int().min(0).max(max);
const taka = (n: number) => `${n.toLocaleString("en-US")} taka`;

const saveSchema = z.object({
  id: z.string().uuid().nullable(),
  customerId: z.string().uuid({ message: "Pick the customer" }),
  date: dayField("Pick the payment date"),
  amount: whole(1_000_000_000).refine(
    (n) => n >= 1,
    "Enter the amount received",
  ),
  bankCharges: whole(10_000_000),
  taxDeducted: whole(1_000_000_000),
  mode: z.string().trim().min(1, "Pick how it was paid").max(40),
  accountId: z.string().uuid().nullable(),
  reference: optionalText(80),
  notes: optionalText(1000),
  poId: z.string().uuid().nullable(),
  allocations: z
    .array(
      z.object({ invoiceId: z.string().uuid(), amount: whole(1_000_000_000) }),
    )
    .max(200),
});

/** The customer's unpaid invoices, with what this payment already applies to each. */
export async function openInvoicesFor(
  customerId: string,
  paymentId: string | null = null,
): Promise<OpenInvoice[]> {
  await requireStaff();
  if (!idSchema.safeParse(customerId).success) return [];
  return openInvoices(customerId, paymentId);
}

/** The customer's purchase orders, newest first, for "Against PO". */
export async function customerPoChoices(
  customerId: string,
): Promise<PoChoice[]> {
  await requireStaff();
  if (!idSchema.safeParse(customerId).success) return [];
  const rows = await prisma.customerPo.findMany({
    where: { customerId },
    orderBy: { date: "desc" },
    take: 100,
    select: { ...poSelect.select, quotation: { select: { number: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    label: `${r.number}, dated ${formatDay(r.date)} (${r.quotation.number})`,
  }));
}

export async function savePayment(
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

  if (v.bankCharges + v.taxDeducted > v.amount)
    return fail(
      v.taxDeducted ? "taxDeducted" : "bankCharges",
      "More is taken off than was paid",
    );

  if (v.accountId && !(await usableAccount(v.accountId, v.id)))
    return fail("accountId", "Pick an account that's switched on");
  const allocations = v.allocations.filter((a) => a.amount > 0);
  const applied = allocations.reduce((n, a) => n + a.amount, 0);
  if (applied > v.amount)
    return fail(
      "allocations",
      "More is applied to invoices than was received. Lower the amounts or raise the amount received.",
    );

  const saved = await withNumber("payment", () =>
    inTurn(async (tx) => {
      const current = v.id
        ? await tx.paymentReceived.findUnique({
            where: { id: v.id },
            select: {
              number: true,
              customerId: true,
              allocations: { select: { invoiceId: true } },
            },
          })
        : null;
      if (v.id && !current) refuse("This payment no longer exists.");
      // Both customers when it moves, always in the same order
      for (const id of [
        ...new Set([v.customerId, current?.customerId ?? v.customerId]),
      ].sort())
        await hold(tx, "customer", id);
      if (!(await tx.customer.count({ where: { id: v.customerId } })))
        refuseField("customerId", "Pick the customer");

      const back = v.id
        ? await tx.refundAllocation.aggregate({
            where: { paymentId: v.id },
            _sum: { amount: true },
          })
        : null;
      const refunded = Number(back?._sum.amount ?? 0);
      if (refunded && v.customerId !== current?.customerId)
        refuseField(
          "customerId",
          "Part of this payment was refunded, so it can't move to another customer.",
        );
      if (v.amount < refunded)
        refuseField(
          "amount",
          `${taka(refunded)} of it was refunded: the amount can't be less.`,
        );
      if (applied > v.amount - refunded)
        refuseField(
          "allocations",
          `${taka(refunded)} of this payment was refunded, so only ${(v.amount - refunded).toLocaleString("en-US")} can be applied.`,
        );
      if (
        v.poId &&
        !(await tx.customerPo.count({
          where: { id: v.poId, customerId: v.customerId },
        }))
      )
        refuseField("poId", "Pick one of this customer's purchase orders");

      // Only to this customer's open invoices, never more than they owe
      const open = new Map(
        (await openInvoices(v.customerId, v.id, tx)).map((i) => [i.id, i]),
      );
      for (const a of allocations) {
        const inv = open.get(a.invoiceId);
        if (!inv)
          return refuseField(
            "allocations",
            "One of the invoices is no longer open. Reload the page.",
          );
        if (a.amount > inv.balance)
          refuseField(
            "allocations",
            `${inv.number} only has ${taka(inv.balance)} left to pay.`,
          );
      }

      const data = {
        customerId: v.customerId,
        date: new Date(`${v.date}T00:00:00Z`),
        amount: v.amount,
        bankCharges: v.bankCharges,
        taxDeducted: v.taxDeducted,
        mode: v.mode,
        accountId: v.accountId,
        reference: v.reference ?? null,
        notes: v.notes ?? null,
        poId: v.poId,
        allocations: { create: allocations },
      };
      const select = { id: true, number: true } as const;
      if (v.id)
        await tx.paymentAllocation.deleteMany({ where: { paymentId: v.id } });
      const row = v.id
        ? await tx.paymentReceived.update({ where: { id: v.id }, data, select })
        : await tx.paymentReceived.create({
            data: {
              ...data,
              number: await nextDocumentNumber("payment", tx),
              recordedById: staff.id,
            },
            select,
          });
      await syncInvoices(
        [...(current?.allocations ?? []), ...allocations].map(
          (a) => a.invoiceId,
        ),
        tx,
      );
      return row;
    }),
  );
  if ("refused" in saved) return saved.refused;

  const by = { staffId: staff.id };
  await logActivities([
    {
      ...by,
      subjectType: "PAYMENT",
      subjectId: saved.id,
      action: v.id ? "edited" : "created",
      detail: v.id ? "Edited the payment" : "Recorded",
    },
    ...(v.id
      ? []
      : [
          {
            ...by,
            subjectType: "CUSTOMER" as const,
            subjectId: v.customerId,
            action: "payment",
            detail: `Payment ${saved.number} of ${taka(v.amount)} received (${v.mode})`,
          },
          ...allocations.map((a) => ({
            ...by,
            subjectType: "INVOICE" as const,
            subjectId: a.invoiceId,
            action: "payment",
            detail: `${taka(a.amount)} paid (${saved.number}, ${v.mode})`,
          })),
        ]),
  ]);
  redirect(`/admin/payments/${saved.id}?saved=1`);
}

/** Switched on, or the one this payment already had. */
const usableAccount = (accountId: string, paymentId: string | null) =>
  prisma.moneyAccount.count({
    where: {
      id: accountId,
      OR: [
        { isActive: true },
        ...(paymentId ? [{ payments: { some: { id: paymentId } } }] : []),
      ],
    },
  });

/** Admins only. The invoices it paid become unpaid again. */
export async function deletePayment(id: string): Promise<AdminActionState> {
  const staff = await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const p = await prisma.paymentReceived.findUnique({
    where: { id },
    select: { number: true, customerId: true },
  });
  if (!p) redirect("/admin/payments");
  const done = await inTurn(async (tx) => {
    await hold(tx, "customer", p.customerId);
    if (await tx.refundAllocation.count({ where: { paymentId: id } }))
      refuse("Part of this payment was refunded. Delete the refund first.");
    const paid = await tx.paymentAllocation.findMany({
      where: { paymentId: id },
      select: { invoiceId: true },
    });
    await tx.activity.deleteMany({
      where: { subjectType: "PAYMENT", subjectId: id },
    });
    await tx.paymentReceived.deleteMany({ where: { id } });
    const invoiceIds = paid.map((a) => a.invoiceId);
    await syncInvoices(invoiceIds, tx);
    return { invoiceIds };
  });
  if ("refused" in done) return { error: done.refused.error };
  await logActivities(
    done.invoiceIds.map((subjectId) => ({
      subjectType: "INVOICE",
      subjectId,
      staffId: staff.id,
      action: "payment",
      detail: `Payment ${p.number} deleted`,
    })),
  );
  redirect("/admin/payments?deleted=1");
}

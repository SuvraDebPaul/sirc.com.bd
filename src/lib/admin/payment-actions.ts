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
import { isUniqueClash } from "@/lib/forms/request-info";
import type { OpenInvoice, PoChoice } from "@/lib/payments/form";
import { prisma } from "@/lib/prisma";
import { dayOf, formatDay } from "@/lib/quotations/dates";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { syncInvoices } from "./billing";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { nextDocumentNumber } from "./numbering";

const idSchema = z.string().uuid();
const taka = (max: number) => z.coerce.number().int().min(0).max(max);

const saveSchema = z.object({
  id: z.string().uuid().nullable(),
  customerId: z.string().uuid({ message: "Pick the customer" }),
  date: dayField("Pick the payment date"),
  amount: taka(1_000_000_000).refine(
    (n) => n >= 1,
    "Enter the amount received",
  ),
  bankCharges: taka(10_000_000),
  taxDeducted: taka(1_000_000_000),
  mode: z.string().trim().min(1, "Pick how it was paid").max(40),
  accountId: z.string().uuid().nullable(),
  reference: optionalText(80),
  notes: optionalText(1000),
  poId: z.string().uuid().nullable(),
  allocations: z
    .array(
      z.object({ invoiceId: z.string().uuid(), amount: taka(1_000_000_000) }),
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
  const rows = await prisma.invoice.findMany({
    where: {
      customerId,
      OR: [
        { status: { in: ["DRAFT", "SENT", "PARTIALLY_PAID"] } },
        ...(paymentId ? [{ allocations: { some: { paymentId } } }] : []),
      ],
    },
    orderBy: [{ invoiceDate: "asc" }, { number: "asc" }],
    select: {
      id: true,
      number: true,
      status: true,
      invoiceDate: true,
      dueDate: true,
      total: true,
      credited: true,
      amountPaid: true,
      quotation: { select: { customerPo: { select: { number: true } } } },
      order: {
        select: {
          quotation: { select: { customerPo: { select: { number: true } } } },
        },
      },
      allocations: paymentId
        ? { where: { paymentId }, select: { amount: true } }
        : false,
    },
  });
  return rows
    .filter((r) => r.status !== "VOID")
    .map((r) => {
      const applied =
        (r.allocations as { amount: number }[] | undefined)?.[0]?.amount ?? 0;
      return {
        id: r.id,
        number: r.number,
        invoiceDate: dayOf(r.invoiceDate),
        dueDate: dayOf(r.dueDate),
        poNumber:
          (r.quotation?.customerPo ?? r.order?.quotation?.customerPo)?.number ??
          null,
        total: r.total,
        balance: Math.max(0, r.total - r.credited - r.amountPaid + applied),
        applied,
      };
    });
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

  const customer = await prisma.customer.findUnique({
    where: { id: v.customerId },
    select: { id: true, name: true, company: true },
  });
  if (!customer) return fail("customerId", "Pick the customer");

  const current = v.id
    ? await prisma.paymentReceived.findUnique({
        where: { id: v.id },
        select: {
          number: true,
          customerId: true,
          accountId: true,
          allocations: { select: { invoiceId: true } },
          refunds: { select: { amount: true } },
        },
      })
    : null;
  if (v.id && !current) return { error: "This payment no longer exists." };
  const refunded = (current?.refunds ?? []).reduce(
    (n, r) => n + Number(r.amount),
    0,
  );
  if (refunded && v.customerId !== current?.customerId)
    return fail(
      "customerId",
      "Part of this payment was refunded, so it can't move to another customer.",
    );
  if (v.amount < refunded)
    return fail(
      "amount",
      `${refunded.toLocaleString("en-US")} taka of it was refunded: the amount can't be less.`,
    );

  if (v.accountId) {
    const account = await prisma.moneyAccount.findUnique({
      where: { id: v.accountId },
      select: { isActive: true },
    });
    if (!account || (!account.isActive && current?.accountId !== v.accountId))
      return fail("accountId", "Pick an account that's switched on");
  }

  if (
    v.poId &&
    !(await prisma.customerPo.findFirst({
      where: { id: v.poId, customerId: customer.id },
      select: { id: true },
    }))
  )
    return fail("poId", "Pick one of this customer's purchase orders");

  // Applied amounts: only to this customer's open invoices, never more than they owe
  const allocations = v.allocations.filter((a) => a.amount > 0);
  const applied = allocations.reduce((n, a) => n + a.amount, 0);
  if (applied > v.amount)
    return fail(
      "allocations",
      "More is applied to invoices than was received. Lower the amounts or raise the amount received.",
    );
  const open = new Map(
    (await openInvoicesFor(customer.id, v.id)).map((i) => [i.id, i]),
  );
  if (applied > v.amount - refunded)
    return fail(
      "allocations",
      `${refunded.toLocaleString("en-US")} taka of this payment was refunded, so only ${(v.amount - refunded).toLocaleString("en-US")} can be applied.`,
    );
  for (const a of allocations) {
    const inv = open.get(a.invoiceId);
    if (!inv)
      return fail(
        "allocations",
        "One of the invoices is no longer open. Reload the page.",
      );
    if (a.amount > inv.balance)
      return fail(
        "allocations",
        `${inv.number} only has ${inv.balance.toLocaleString("en-US")} taka left to pay.`,
      );
  }

  const data = {
    customerId: customer.id,
    date: new Date(`${v.date}T00:00:00Z`),
    amount: v.amount,
    bankCharges: v.bankCharges,
    taxDeducted: v.taxDeducted,
    mode: v.mode,
    accountId: v.accountId,
    reference: v.reference ?? null,
    notes: v.notes ?? null,
    poId: v.poId,
  };

  let id = v.id;
  let number = current?.number ?? "";
  if (v.id && current) {
    await prisma.$transaction([
      prisma.paymentAllocation.deleteMany({ where: { paymentId: v.id } }),
      prisma.paymentReceived.update({
        where: { id: v.id },
        data: { ...data, allocations: { create: allocations } },
      }),
    ]);
    await syncInvoices([
      ...current.allocations.map((a) => a.invoiceId),
      ...allocations.map((a) => a.invoiceId),
    ]);
    await logActivity(
      "PAYMENT",
      v.id,
      staff.id,
      "edited",
      "Edited the payment",
    );
  } else {
    for (let attempt = 0; attempt < 3 && !id; attempt++) {
      try {
        const created = await prisma.paymentReceived.create({
          select: { id: true, number: true },
          data: {
            ...data,
            number: await nextDocumentNumber("payment"),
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
    await syncInvoices(allocations.map((a) => a.invoiceId));
    await logActivity("PAYMENT", id, staff.id, "created", "Recorded");
    await logActivity(
      "CUSTOMER",
      customer.id,
      staff.id,
      "payment",
      `Payment ${number} of ${v.amount.toLocaleString("en-US")} taka received (${v.mode})`,
    );
    for (const a of allocations)
      await logActivity(
        "INVOICE",
        a.invoiceId,
        staff.id,
        "payment",
        `${a.amount.toLocaleString("en-US")} taka paid (${number}, ${v.mode})`,
      );
  }
  redirect(`/admin/payments/${id}?saved=1`);
}

/** Admins only. The invoices it paid become unpaid again. */
export async function deletePayment(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const p = await prisma.paymentReceived.findUnique({
    where: { id },
    select: {
      number: true,
      allocations: { select: { invoiceId: true } },
      _count: { select: { refunds: true } },
    },
  });
  if (!p) redirect("/admin/payments");
  if (p._count.refunds)
    return {
      error: "Part of this payment was refunded. Delete the refund first.",
    };
  const staff = await requireStaff();
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "PAYMENT", subjectId: id },
    }),
    prisma.paymentReceived.delete({ where: { id } }),
  ]);
  const invoiceIds = p.allocations.map((a) => a.invoiceId);
  await syncInvoices(invoiceIds);
  for (const invoiceId of invoiceIds)
    await logActivity(
      "INVOICE",
      invoiceId,
      staff.id,
      "payment",
      `Payment ${p.number} deleted`,
    );
  redirect("/admin/payments?deleted=1");
}

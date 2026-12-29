// src/lib/admin/shared/actions.ts
// Back-office changes to orders and leads. Each action checks the session itself
// (proxy.ts is only a first filter), records who did what, then refreshes the page.
"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { requireStaff } from "@/lib/auth/session";
import { idSchema } from "@/lib/forms/fields";
import { emailOrderStatus, sendLater } from "@/lib/mail/alerts";
import { prisma } from "@/lib/prisma";
import { logActivity } from "./activity-log";
import {
  leadStatuses,
  leadStatusName,
  orderNext,
  orderStatuses,
  orderStatusName,
} from "./labels";
import { hold, inTurn, refuse } from "./turns";

export type AdminActionState = { ok?: boolean; error?: string };

const noteSchema = z
  .string()
  .trim()
  .min(1, "Write a note first.")
  .max(2000, "Keep notes under 2,000 characters.");

/* ---------------------------------------------------------------- orders */

export async function setOrderStatus(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const staff = await requireStaff();
  const id = idSchema.safeParse(formData.get("id"));
  const to = pick(orderStatuses, formData.get("status"));
  if (!id.success || !to) return { error: "Invalid request." };

  const order = await prisma.order.findUnique({
    where: { id: id.data },
    select: { status: true },
  });
  if (!order) return { error: "This order no longer exists." };
  if (!orderNext[order.status].includes(to)) {
    return {
      error: `An order that is ${orderStatusName[order.status].toLowerCase()} can't be moved to ${orderStatusName[to].toLowerCase()}.`,
    };
  }

  const done = await inTurn(async (tx) => {
    await hold(tx, "order", id.data);
    if (to === "CANCELLED") await checkOrderCanGo(tx, id.data);
    // Only if nobody changed it in the meantime
    const { count } = await tx.order.updateMany({
      where: { id: id.data, status: order.status },
      data: { status: to },
    });
    if (!count)
      refuse("Someone else just changed this order. Reload to see it.");
    return {};
  });
  if ("refused" in done) return { error: done.refused.error };

  await logActivity(
    "ORDER",
    id.data,
    staff.id,
    "status",
    `${orderStatusName[order.status]} → ${orderStatusName[to]}`,
  );
  sendLater(() => emailOrderStatus(id.data));
  refresh();
  return { ok: true };
}

/** Goods or money still on an order would be left hanging if it was cancelled. */
async function checkOrderCanGo(tx: Db, orderId: string) {
  const [challans, invoices] = await Promise.all([
    tx.delivery.count({ where: { orderId, status: { not: "CANCELLED" } } }),
    tx.invoice.findMany({
      where: {
        status: { not: "VOID" },
        OR: [{ orderId }, { quotation: { orderId } }],
      },
      select: { number: true, total: true, credited: true },
    }),
  ]);
  if (challans)
    refuse(
      `This order has ${challans} delivery challan${challans === 1 ? "" : "s"}. Cancel ${challans === 1 ? "it" : "them"} first.`,
    );
  const open = invoices.find((i) => i.total > i.credited);
  if (open)
    refuse(
      `Invoice ${open.number} still charges the customer for this order. Void it, or make a credit note for it, first.`,
    );
}

/* ----------------------------------------------------------------- leads */

export async function setLeadStatus(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const staff = await requireStaff();
  const id = idSchema.safeParse(formData.get("id"));
  const to = pick(leadStatuses, formData.get("status"));
  if (!id.success || !to) return { error: "Invalid request." };

  const lead = await prisma.quoteRequest.findUnique({
    where: { id: id.data },
    select: { status: true },
  });
  if (!lead) return { error: "This request no longer exists." };
  if (lead.status === to) return { ok: true };

  await prisma.quoteRequest.update({
    where: { id: id.data },
    data: { status: to },
  });
  await logActivity(
    "LEAD",
    id.data,
    staff.id,
    "status",
    `${leadStatusName[lead.status]} → ${leadStatusName[to]}`,
  );
  refresh();
  return { ok: true };
}

/* ----------------------------------------------------------------- notes */

/** Notes are timeline entries, so nobody's note gets overwritten. */
export async function addNote(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const staff = await requireStaff();
  const id = idSchema.safeParse(formData.get("id"));
  const subject = z
    .enum([
      "ORDER",
      "LEAD",
      "CUSTOMER",
      "QUOTATION",
      "INVOICE",
      "PAYMENT",
      "DELIVERY",
      "SUPPLIER",
      "PURCHASE",
      "SUPPLIER_PAYMENT",
      "CREDIT_NOTE",
      "REFUND",
      "WARRANTY",
      "REPAIR",
    ])
    .safeParse(formData.get("subject"));
  const note = noteSchema.safeParse(formData.get("note"));
  if (!id.success || !subject.success) return { error: "Invalid request." };
  if (!note.success) return { error: note.error.issues[0]?.message };

  const where = { where: { id: id.data } };
  const exists = await {
    ORDER: () => prisma.order.count(where),
    LEAD: () => prisma.quoteRequest.count(where),
    CUSTOMER: () => prisma.customer.count(where),
    QUOTATION: () => prisma.quotation.count(where),
    INVOICE: () => prisma.invoice.count(where),
    PAYMENT: () => prisma.paymentReceived.count(where),
    DELIVERY: () => prisma.delivery.count(where),
    SUPPLIER: () => prisma.supplier.count(where),
    PURCHASE: () => prisma.purchase.count(where),
    SUPPLIER_PAYMENT: () => prisma.supplierPayment.count(where),
    CREDIT_NOTE: () => prisma.creditNote.count(where),
    REFUND: () => prisma.refund.count(where),
    WARRANTY: () => prisma.warrantyCertificate.count(where),
    REPAIR: () => prisma.repairJob.count(where),
  }[subject.data]();
  if (!exists) return { error: "This record no longer exists." };

  await logActivity(subject.data, id.data, staff.id, "note", note.data);
  refresh();
  return { ok: true };
}

const pick = <T extends string>(
  list: readonly T[],
  value: FormDataEntryValue | null,
) => list.find((v) => v === value);

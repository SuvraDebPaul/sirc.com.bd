// src/lib/admin/sales/open-bills.ts
// What can still be paid: a customer's open invoices and a supplier's open purchases. Used by
// the payment forms and, inside the transaction, by the saves. Not a "use server" file:
// callers check the session.
import "server-only";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { dayOf } from "@/lib/dates";
import type { OpenInvoice } from "@/lib/payments/form";
import { prisma } from "@/lib/prisma";
import type { OpenPurchase } from "@/lib/purchases/form";
import { purchaseDue, round2 } from "@/lib/purchases/money";

/** The customer's unpaid invoices, with what this payment already applies to each. */
export async function openInvoices(
  customerId: string,
  paymentId: string | null = null,
  db: Db = prisma,
): Promise<OpenInvoice[]> {
  const rows = await db.invoice.findMany({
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

/** Purchases still to be paid, with what this payment already applies to each. */
export async function openPurchases(
  supplierId: string,
  paymentId: string | null = null,
  db: Db = prisma,
): Promise<OpenPurchase[]> {
  const rows = await db.purchase.findMany({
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
      allocations: {
        where: { paymentId: paymentId ?? "" },
        select: { amount: true },
      },
    },
  });
  return rows.map((r) => {
    const applied = Number(r.allocations[0]?.amount ?? 0);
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

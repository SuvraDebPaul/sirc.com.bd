// src/lib/admin/billing.ts
// Keeps invoices in step with the payments applied to them and their credit notes. Not a
// "use server" file: called by the actions after they change money.
import "server-only";
import { prisma } from "@/lib/prisma";
import type { InvoiceStatus } from "../../../generated/prisma/enums";
import type { Db } from "./stock-levels";

/** What an invoice's status should be, given its total less credit notes and what's paid. */
export function paidStatus(
  current: InvoiceStatus,
  total: number,
  paid: number,
): InvoiceStatus {
  if (current === "VOID") return "VOID";
  if (current !== "DRAFT" && total <= 0) return "PAID";
  if (paid > 0 && paid >= total) return "PAID";
  if (paid > 0) return "PARTIALLY_PAID";
  return current === "DRAFT" ? "DRAFT" : "SENT";
}

/** Recounts what's paid and credited, and sets the status to match. */
export async function syncInvoices(ids: string[], db: Db = prisma) {
  for (const id of new Set(ids)) {
    const [inv, sum, notes] = await Promise.all([
      db.invoice.findUnique({
        where: { id },
        select: { status: true, total: true },
      }),
      db.paymentAllocation.aggregate({
        where: { invoiceId: id },
        _sum: { amount: true },
      }),
      db.creditNote.aggregate({
        where: { invoiceId: id },
        _sum: { total: true },
      }),
    ]);
    if (!inv) continue;
    const paid = sum._sum.amount ?? 0;
    const credited = Number(notes._sum.total ?? 0);
    await db.invoice.update({
      where: { id },
      data: {
        amountPaid: paid,
        credited,
        status: paidStatus(inv.status, inv.total - credited, paid),
      },
    });
  }
}

/** A customer's money position: unpaid invoices and advance not yet applied. */
export async function customerBalance(customerId: string) {
  const [open, received, applied, refunded] = await Promise.all([
    prisma.invoice.aggregate({
      where: { customerId, status: { in: ["SENT", "PARTIALLY_PAID"] } },
      _sum: { total: true, credited: true, amountPaid: true },
    }),
    prisma.paymentReceived.aggregate({
      where: { customerId },
      _sum: { amount: true },
    }),
    prisma.paymentAllocation.aggregate({
      where: { payment: { customerId } },
      _sum: { amount: true },
    }),
    prisma.refund.aggregate({
      where: { customerId },
      _sum: { amountTaka: true },
    }),
  ]);
  return {
    outstanding:
      (open._sum.total ?? 0) -
      (open._sum.credited ?? 0) -
      (open._sum.amountPaid ?? 0),
    unusedCredit:
      (received._sum.amount ?? 0) -
      (applied._sum.amount ?? 0) -
      (refunded._sum.amountTaka ?? 0),
  };
}

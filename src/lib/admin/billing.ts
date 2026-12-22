// src/lib/admin/billing.ts
// Keeps invoices in step with the payments applied to them. Not a "use server" file:
// called by the invoice and payment actions after they change money.
import "server-only";
import { prisma } from "@/lib/prisma";
import type { InvoiceStatus } from "../../../generated/prisma/enums";

/** What an invoice's status should be, given what's been paid. */
export function paidStatus(
  current: InvoiceStatus,
  total: number,
  paid: number,
): InvoiceStatus {
  if (current === "VOID") return "VOID";
  if (paid > 0 && paid >= total) return "PAID";
  if (paid > 0) return "PARTIALLY_PAID";
  return current === "DRAFT" ? "DRAFT" : "SENT";
}

/** Recounts amountPaid from the allocations and sets the status to match. */
export async function syncInvoices(ids: string[]) {
  for (const id of new Set(ids)) {
    const [inv, sum] = await Promise.all([
      prisma.invoice.findUnique({
        where: { id },
        select: { status: true, total: true },
      }),
      prisma.paymentAllocation.aggregate({
        where: { invoiceId: id },
        _sum: { amount: true },
      }),
    ]);
    if (!inv) continue;
    const paid = sum._sum.amount ?? 0;
    await prisma.invoice.update({
      where: { id },
      data: {
        amountPaid: paid,
        status: paidStatus(inv.status, inv.total, paid),
      },
    });
  }
}

/** A customer's money position: unpaid invoices and advance not yet applied. */
export async function customerBalance(customerId: string) {
  const [open, received, applied] = await Promise.all([
    prisma.invoice.aggregate({
      where: { customerId, status: { in: ["SENT", "PARTIALLY_PAID"] } },
      _sum: { total: true, amountPaid: true },
    }),
    prisma.paymentReceived.aggregate({
      where: { customerId },
      _sum: { amount: true },
    }),
    prisma.paymentAllocation.aggregate({
      where: { payment: { customerId } },
      _sum: { amount: true },
    }),
  ]);
  return {
    outstanding: (open._sum.total ?? 0) - (open._sum.amountPaid ?? 0),
    unusedCredit: (received._sum.amount ?? 0) - (applied._sum.amount ?? 0),
  };
}

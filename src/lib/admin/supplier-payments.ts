// src/lib/admin/supplier-payments.ts
// Reads for the Payments Made pages. Every function checks the session itself.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { unusedOf } from "@/lib/payments/unused";
import { prisma } from "@/lib/prisma";
import type { SupplierPaymentFormValues } from "@/lib/purchases/form";
import { TAKA } from "@/lib/purchases/money";
import { dayOf, dhakaToday } from "@/lib/quotations/dates";
import { getSalesSettings } from "@/lib/settings";
import type { Prisma } from "../../../generated/prisma/client";
import { activeMoneyAccounts } from "./money-accounts";
import { peekDocumentCounter } from "./numbering";
import { PAGE_SIZE } from "./queries";
import { openPurchasesFor } from "./supplier-payment-actions";

const UUID = /^[0-9a-f-]{36}$/i;

export async function listSupplierPayments(params: {
  q?: string;
  page?: string;
}) {
  await requireStaff();
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const term = params.q?.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  const where: Prisma.SupplierPaymentWhereInput = term
    ? {
        OR: [
          { number: like },
          { reference: like },
          { supplier: { name: like } },
          {
            allocations: {
              some: {
                purchase: { OR: [{ number: like }, { billNumber: like }] },
              },
            },
          },
        ],
      }
    : {};
  const month = {
    date: { gte: new Date(`${dhakaToday().slice(0, 8)}01T00:00:00Z`) },
  };
  const [rows, total, thisMonth] = await Promise.all([
    prisma.supplierPayment.findMany({
      where,
      orderBy: [{ date: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        date: true,
        currency: true,
        amount: true,
        amountTaka: true,
        mode: true,
        reference: true,
        supplier: { select: { name: true } },
        allocations: {
          select: { amount: true, purchase: { select: { number: true } } },
        },
        refunds: { select: { amount: true } },
      },
    }),
    prisma.supplierPayment.count({ where }),
    prisma.supplierPayment.aggregate({
      where: month,
      _sum: { amountTaka: true },
      _count: true,
    }),
  ]);
  return {
    rows: rows.map((r) => ({
      ...r,
      amount: Number(r.amount),
      unused: unusedOf(r),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    thisMonth: thisMonth._sum.amountTaka ?? 0,
    thisMonthCount: thisMonth._count,
  };
}

export async function getSupplierPayment(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const p = await prisma.supplierPayment.findUnique({
    where: { id },
    include: {
      supplier: { select: { id: true, name: true } },
      account: { select: { name: true } },
      refunds: {
        orderBy: { refund: { date: "asc" } },
        select: {
          amount: true,
          refund: { select: { id: true, number: true, date: true } },
        },
      },
      recordedBy: { select: { name: true } },
      allocations: {
        orderBy: { purchase: { orderDate: "asc" } },
        select: {
          amount: true,
          amountTaka: true,
          purchase: {
            select: { id: true, number: true, billNumber: true, total: true },
          },
        },
      },
    },
  });
  if (!p) return null;
  return {
    ...p,
    amount: Number(p.amount),
    unused: unusedOf(p),
    refunds: p.refunds.map((r) => ({ ...r.refund, amount: Number(r.amount) })),
    allocations: p.allocations.map((a) => ({
      ...a,
      amount: Number(a.amount),
      purchase: { ...a.purchase, total: Number(a.purchase.total) },
    })),
  };
}

/** The form: blank, for a supplier, for one purchase (its balance filled in), or an edit. */
export async function supplierPaymentValues(from: {
  id?: string;
  supplier?: string;
  purchase?: string;
}): Promise<SupplierPaymentFormValues | null> {
  await requireStaff();
  const [sales, active] = await Promise.all([
    getSalesSettings(),
    activeMoneyAccounts(),
  ]);
  const accounts = active.map((a) => ({ id: a.id, name: a.name }));
  const modes = sales.paymentModes;

  if (from.id) {
    if (!UUID.test(from.id)) return null;
    const p = await prisma.supplierPayment.findUnique({
      where: { id: from.id },
      include: {
        supplier: { select: { id: true, name: true } },
        account: { select: { id: true, name: true } },
      },
    });
    if (!p) return null;
    return {
      id: p.id,
      number: p.number,
      supplier: { id: p.supplier.id, label: p.supplier.name },
      date: dayOf(p.date),
      currency: p.currency,
      amount: Number(p.amount),
      amountTaka: p.amountTaka,
      mode: p.mode,
      modes: modes.includes(p.mode) ? modes : [...modes, p.mode],
      accountId: p.accountId,
      // A switched-off account stays selectable on payments already made from it
      accounts:
        p.account && !accounts.some((a) => a.id === p.account?.id)
          ? [...accounts, p.account]
          : accounts,
      reference: p.reference ?? "",
      notes: p.notes ?? "",
      purchases: await openPurchasesFor(p.supplierId, p.id),
    };
  }

  const blank: SupplierPaymentFormValues = {
    id: null,
    number: (await peekDocumentCounter("supplierPayment")).preview,
    supplier: null,
    date: dhakaToday(),
    currency: TAKA,
    amount: 0,
    amountTaka: 0,
    mode: modes[0] ?? "Cash",
    modes,
    accountId: accounts[0]?.id ?? null,
    accounts,
    reference: "",
    notes: "",
    purchases: [],
  };
  const purchase =
    from.purchase && UUID.test(from.purchase)
      ? await prisma.purchase.findUnique({
          where: { id: from.purchase },
          select: {
            id: true,
            exchangeRate: true,
            currency: true,
            supplier: { select: { id: true, name: true, currency: true } },
          },
        })
      : null;
  const supplier =
    purchase?.supplier ??
    (from.supplier && UUID.test(from.supplier)
      ? await prisma.supplier.findUnique({
          where: { id: from.supplier },
          select: { id: true, name: true, currency: true },
        })
      : null);
  if (!supplier) return blank;
  const purchases = await openPurchasesFor(supplier.id);
  const target = purchase
    ? purchases.find((p) => p.id === purchase.id)
    : undefined;
  const amount = target?.balance ?? 0;
  return {
    ...blank,
    supplier: { id: supplier.id, label: supplier.name },
    currency: purchase?.currency ?? supplier.currency,
    amount,
    // A starting point: what the bank really charged goes here
    amountTaka: Math.round(amount * Number(purchase?.exchangeRate ?? 1)),
    purchases: purchases.map((p) =>
      p.id === target?.id ? { ...p, applied: p.balance } : p,
    ),
  };
}

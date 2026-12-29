// src/lib/admin/purchases/supplier-payments.ts
// Reads for the Payments Made pages. Every function checks the session itself.
import { PAGE_SIZE } from "@/lib/admin/shared/list-params";
import { pageNumber } from "@/lib/admin/shared/list-query";
import "server-only";
import type { Prisma } from "@db/client";
import { io } from "next/cache";
import { cache } from "react";
import { activeMoneyAccounts } from "@/lib/admin/accounts/money-accounts";
import { paymentDates, paymentTimes } from "@/lib/admin/shared/labels";
import { peekDocumentCounter } from "@/lib/admin/shared/numbering";
import { requireStaff } from "@/lib/auth/session";
import { dayOf, dhakaToday } from "@/lib/dates";
import { unusedOf } from "@/lib/payments/unused";
import { prisma } from "@/lib/prisma";
import type { SupplierPaymentFormValues } from "@/lib/purchases/form";
import { TAKA } from "@/lib/purchases/money";
import { getSalesSettings } from "@/lib/settings";
import { openPurchasesFor } from "./supplier-payment-actions";
import { supplierPeople } from "./suppliers";

const UUID = /^[0-9a-f-]{36}$/i;

/** Purchases that can still take a payment. */
const openPurchases = {
  where: {
    status: { in: ["ORDERED", "RECEIVED"] },
    creditClosed: false,
    amountPaid: { lt: prisma.purchase.fields.total },
  },
  select: { currency: true },
} satisfies Prisma.Supplier$purchasesArgs;

/** Payments with money left, in taka at each one's own rate. Read once per page. */
const supplierAdvances = cache(async () => {
  const rows = await prisma.supplierPayment.findMany({
    select: {
      id: true,
      supplierId: true,
      amount: true,
      amountTaka: true,
      allocations: { select: { amount: true } },
      refunds: { select: { amount: true } },
    },
  });
  return rows.flatMap((p) => {
    const left = unusedOf(p);
    return left > 0
      ? [
          {
            id: p.id,
            supplierId: p.supplierId,
            taka: (left / Number(p.amount)) * p.amountTaka,
          },
        ]
      : [];
  });
});

/** The figures above the payments list. What they add up to is for admins only. */
export async function getSupplierPaymentFigures() {
  const staff = await requireStaff();
  await io();
  const admin = staff.role === "ADMIN";
  const [month, last, advances] = await Promise.all([
    prisma.supplierPayment.findMany({
      where: { date: paymentDates("month") },
      select: { id: true, amountTaka: true },
    }),
    prisma.supplierPayment.aggregate({
      where: { date: paymentDates("last") },
      _sum: { amountTaka: true },
      _count: true,
    }),
    supplierAdvances(),
  ]);
  const free = new Set(advances.map((a) => a.id));
  return {
    staff,
    month: {
      count: month.length,
      /** Null for staff. */
      taka: admin ? month.reduce((n, p) => n + p.amountTaka, 0) : null,
    },
    monthAdvances: month.filter((p) => free.has(p.id)).length,
    last: {
      count: last._count,
      taka: admin ? (last._sum.amountTaka ?? 0) : null,
    },
    advances: {
      count: advances.length,
      suppliers: new Set(advances.map((a) => a.supplierId)).size,
      taka: admin ? Math.round(advances.reduce((n, a) => n + a.taka, 0)) : null,
    },
  };
}

export async function listSupplierPayments(params: {
  q?: string;
  page?: string;
  mode?: string;
  when?: string;
  /** "advance": only those with money left. */
  left?: string;
}) {
  await requireStaff();
  const page = pageNumber(params.page);
  const term = params.q?.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  const mode = params.mode?.trim().slice(0, 40) || undefined;
  const when = paymentTimes.find((t) => t === params.when);
  const left = params.left === "advance";
  const where: Prisma.SupplierPaymentWhereInput = {
    ...(mode ? { mode } : {}),
    ...(when ? { date: paymentDates(when) } : {}),
    ...(left
      ? { id: { in: (await supplierAdvances()).map((a) => a.id) } }
      : {}),
    ...(term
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
      : {}),
  };
  const [rows, total, modes] = await Promise.all([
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
        supplier: {
          select: {
            name: true,
            phone: true,
            email: true,
            contacts: true,
            purchases: openPurchases,
          },
        },
        allocations: {
          select: { amount: true, purchase: { select: { number: true } } },
        },
        refunds: { select: { amount: true } },
      },
    }),
    prisma.supplierPayment.count({ where }),
    prisma.supplierPayment.groupBy({
      by: ["mode"],
      _count: true,
      orderBy: { mode: "asc" },
    }),
  ]);
  return {
    rows: rows.map(({ supplier, ...r }) => {
      const [main] = supplierPeople(supplier.contacts);
      return {
        ...r,
        amount: Number(r.amount),
        unused: unusedOf(r),
        supplier: {
          name: supplier.name,
          person: main?.name ?? null,
          phone: main?.phone || supplier.phone,
          email: main?.email || supplier.email,
        },
        /** They have a purchase the rest of it can go on. */
        payable: supplier.purchases.some((p) => p.currency === r.currency),
      };
    }),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    mode,
    when,
    left,
    modes: modes.map((m) => ({ mode: m.mode, count: m._count })),
  };
}

export async function getSupplierPayment(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const p = await prisma.supplierPayment.findUnique({
    where: { id },
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          country: true,
          phone: true,
          email: true,
          contacts: true,
          purchases: openPurchases,
        },
      },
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
  const { contacts, purchases, ...supplier } = p.supplier;
  const [main] = supplierPeople(contacts);
  return {
    ...p,
    supplier: {
      ...supplier,
      person: main?.name ?? null,
      phone: main?.phone || supplier.phone,
      email: main?.email || supplier.email,
    },
    /** They have a purchase the rest of it can go on. */
    payable: purchases.some((o) => o.currency === p.currency),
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

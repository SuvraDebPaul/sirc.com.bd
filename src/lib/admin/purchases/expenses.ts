// src/lib/admin/purchases/expenses.ts
// Reads for the Expenses pages. Every function checks the session itself.
import { PAGE_SIZE } from "@/lib/admin/shared/list-params";
import { pageNumber } from "@/lib/admin/shared/list-query";
import "server-only";
import type { Prisma } from "@db/client";
import { io } from "next/cache";
import { activeMoneyAccounts } from "@/lib/admin/accounts/money-accounts";
import { type ExpenseKind, expenseKinds } from "@/lib/admin/shared/labels";
import { peekDocumentCounter } from "@/lib/admin/shared/numbering";
import { requireStaff } from "@/lib/auth/session";
import { dayDate, dayOf, dhakaToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import type { ExpenseFormValues } from "@/lib/purchases/form";
import { getSalesSettings } from "@/lib/settings";
import { orderLabel, purchaseLabel } from "./purchases";

const UUID = /^[0-9a-f-]{36}$/i;

const purchaseRef = {
  select: {
    id: true,
    number: true,
    orderDate: true,
    supplier: { select: { name: true } },
  },
} as const;
const orderRef = {
  select: { id: true, number: true, name: true, company: true },
} as const;

/** "2026-12" → its first day and the first day of the next month. */
function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return {
    gte: new Date(Date.UTC(y, m - 1, 1)),
    lt: new Date(Date.UTC(y, m, 1)),
  };
}

const kindWhere: Record<ExpenseKind, Prisma.ExpenseWhereInput> = {
  business: { purchaseId: null, orderId: null },
  import: { purchaseId: { not: null } },
  deal: { purchaseId: null, orderId: { not: null } },
};

const kindCounts = async (where: Prisma.ExpenseWhereInput) => {
  const [business, abroad, deal] = await Promise.all(
    expenseKinds.map((k) =>
      prisma.expense.aggregate({
        where: { AND: [where, kindWhere[k]] },
        _count: true,
        _sum: { amount: true },
      }),
    ),
  );
  return { business, import: abroad, deal };
};

/** The figures above the expenses list. What they add up to is for admins only. */
export async function getExpenseFigures() {
  const staff = await requireStaff();
  await io();
  const admin = staff.role === "ADMIN";
  const month = dhakaToday().slice(0, 7);
  const inMonth = { date: monthRange(month) };
  const noReceipt = { filePublicId: null };
  const before = dayDate(`${month}-01`);
  before.setUTCMonth(before.getUTCMonth() - 1);
  const [kinds, last, missing, missingNow] = await Promise.all([
    kindCounts(inMonth),
    prisma.expense.aggregate({
      where: { date: monthRange(before.toISOString().slice(0, 7)) },
      _count: true,
      _sum: { amount: true },
    }),
    prisma.expense.count({ where: noReceipt }),
    prisma.expense.count({ where: { ...inMonth, ...noReceipt } }),
  ]);
  /** `taka` is null for staff. */
  const figure = (
    ...parts: { _count: number; _sum: { amount: number | null } }[]
  ) => ({
    count: parts.reduce((n, p) => n + p._count, 0),
    taka: admin ? parts.reduce((n, p) => n + (p._sum.amount ?? 0), 0) : null,
  });
  return {
    month,
    all: figure(kinds.business, kinds.import, kinds.deal),
    business: figure(kinds.business),
    import: figure(kinds.import),
    deal: figure(kinds.deal),
    last: figure(last),
    /** Without a photo of the receipt: ever, and this month's. */
    missing,
    missingNow,
  };
}

export async function listExpenses(params: {
  q?: string;
  page?: string;
  kind?: string;
  /** "none": only those without one. */
  receipt?: string;
  category?: string;
  /** "2026-12"; empty = all time. */
  month?: string;
}) {
  const staff = await requireStaff();
  const admin = staff.role === "ADMIN";
  const page = pageNumber(params.page);
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(params.month ?? "")
    ? params.month
    : undefined;
  const category = params.category?.trim().slice(0, 80) || undefined;
  const term = params.q?.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  const inMonth = month ? { date: monthRange(month) } : {};
  const kind = expenseKinds.find((k) => k === params.kind);
  const noReceipt = params.receipt === "none";
  // What the category amounts cover too
  const scope: Prisma.ExpenseWhereInput = {
    ...inMonth,
    ...(kind ? kindWhere[kind] : {}),
    ...(noReceipt ? { filePublicId: null } : {}),
  };
  const where: Prisma.ExpenseWhereInput = {
    ...scope,
    ...(category ? { category } : {}),
    ...(term
      ? {
          OR: [
            { number: like },
            { category: like },
            { payee: like },
            { reference: like },
            { notes: like },
            { purchase: { number: like } },
            { order: { number: like } },
          ],
        }
      : {}),
  };
  const [rows, total, sum, categories, kinds, days] = await Promise.all([
    prisma.expense.findMany({
      where,
      orderBy: [{ date: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        date: true,
        category: true,
        amount: true,
        mode: true,
        payee: true,
        reference: true,
        notes: true,
        filePublicId: true,
        account: { select: { name: true } },
        purchase: purchaseRef,
        order: orderRef,
      },
    }),
    prisma.expense.count({ where }),
    prisma.expense.aggregate({ where, _sum: { amount: true } }),
    prisma.expense.groupBy({
      by: ["category"],
      where: scope,
      _count: true,
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
    kindCounts(inMonth),
    prisma.expense.groupBy({ by: ["date"], orderBy: { date: "desc" } }),
  ]);
  return {
    rows: rows.map(({ filePublicId, ...r }) => ({
      ...r,
      hasFile: Boolean(filePublicId),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    month,
    /** Months with an expense in them, latest first. */
    months: [...new Set(days.map((d) => dayOf(d.date).slice(0, 7)))],
    kind,
    kinds: {
      business: kinds.business._count,
      import: kinds.import._count,
      deal: kinds.deal._count,
    },
    noReceipt,
    category,
    /** What the list adds up to; null for staff. */
    sum: admin ? (sum._sum.amount ?? 0) : null,
    categories: categories.map((c) => ({
      name: c.category,
      count: c._count,
      amount: admin ? (c._sum.amount ?? 0) : null,
    })),
  };
}

/** Expenses spent on one sales order. */
export async function expensesForOrder(orderId: string) {
  await requireStaff();
  return prisma.expense.findMany({
    where: { orderId },
    orderBy: [{ date: "asc" }, { number: "asc" }],
    select: { id: true, date: true, category: true, payee: true, amount: true },
  });
}

/** The form: blank, for a purchase (import cost), for a deal, or an edit. */
export async function expenseValues(from: {
  id?: string;
  purchase?: string;
  order?: string;
}): Promise<ExpenseFormValues | null> {
  await requireStaff();
  const [sales, active] = await Promise.all([
    getSalesSettings(),
    activeMoneyAccounts(),
  ]);
  const accounts = active.map((a) => ({ id: a.id, name: a.name }));
  const modes = sales.paymentModes;
  const categories = sales.expenseCategories;
  const withOwn = (list: string[], value: string) =>
    list.includes(value) ? list : [...list, value];

  if (from.id) {
    if (!UUID.test(from.id)) return null;
    const e = await prisma.expense.findUnique({
      where: { id: from.id },
      include: {
        account: { select: { id: true, name: true } },
        purchase: purchaseRef,
        order: orderRef,
      },
    });
    if (!e) return null;
    return {
      id: e.id,
      number: e.number,
      date: dayOf(e.date),
      category: e.category,
      categories: withOwn(categories, e.category),
      amount: e.amount,
      mode: e.mode,
      modes: withOwn(modes, e.mode),
      accountId: e.accountId,
      accounts:
        e.account && !accounts.some((a) => a.id === e.account?.id)
          ? [...accounts, e.account]
          : accounts,
      payee: e.payee ?? "",
      reference: e.reference ?? "",
      notes: e.notes ?? "",
      link: e.purchase
        ? {
            type: "purchase",
            id: e.purchase.id,
            label: purchaseLabel(e.purchase),
          }
        : e.order
          ? { type: "order", id: e.order.id, label: orderLabel(e.order) }
          : null,
      fileName: e.fileName,
    };
  }

  const [purchase, order] = await Promise.all([
    from.purchase && UUID.test(from.purchase)
      ? prisma.purchase.findUnique({
          where: { id: from.purchase },
          ...purchaseRef,
        })
      : null,
    from.order && UUID.test(from.order)
      ? prisma.order.findUnique({ where: { id: from.order }, ...orderRef })
      : null,
  ]);
  return {
    id: null,
    number: (await peekDocumentCounter("expense")).preview,
    date: dhakaToday(),
    category: "",
    categories,
    amount: 0,
    mode: modes[0] ?? "Cash",
    modes,
    accountId: accounts[0]?.id ?? null,
    accounts,
    payee: "",
    reference: "",
    notes: "",
    link: purchase
      ? { type: "purchase", id: purchase.id, label: purchaseLabel(purchase) }
      : order
        ? { type: "order", id: order.id, label: orderLabel(order) }
        : null,
    fileName: null,
  };
}

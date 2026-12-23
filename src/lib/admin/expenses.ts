// src/lib/admin/expenses.ts
// Reads for the Expenses pages. Every function checks the session itself.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import type { ExpenseFormValues } from "@/lib/purchases/form";
import { dayOf, dhakaToday } from "@/lib/quotations/dates";
import { getSalesSettings } from "@/lib/settings";
import type { Prisma } from "../../../generated/prisma/client";
import { activeMoneyAccounts } from "./money-accounts";
import { peekDocumentCounter } from "./numbering";
import { orderLabel, purchaseLabel } from "./purchases";
import { PAGE_SIZE } from "./queries";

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

export async function listExpenses(params: {
  q?: string;
  page?: string;
  category?: string;
  /** "2026-12"; empty = all time. */
  month?: string;
}) {
  await requireStaff();
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(params.month ?? "")
    ? params.month
    : undefined;
  const category = params.category?.trim().slice(0, 80) || undefined;
  const term = params.q?.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  const inMonth = month ? { date: monthRange(month) } : {};
  const where: Prisma.ExpenseWhereInput = {
    ...inMonth,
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
  const [rows, total, sum, categories] = await Promise.all([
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
        notes: true,
        filePublicId: true,
        account: { select: { name: true } },
        purchase: { select: { id: true, number: true } },
        order: { select: { id: true, number: true } },
      },
    }),
    prisma.expense.count({ where }),
    prisma.expense.aggregate({ where, _sum: { amount: true } }),
    prisma.expense.groupBy({
      by: ["category"],
      where: inMonth,
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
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
    category,
    sum: sum._sum.amount ?? 0,
    categories: categories.map((c) => ({
      name: c.category,
      amount: c._sum.amount ?? 0,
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

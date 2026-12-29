// src/lib/admin/overview/money-overview.ts
// The money part of the overview, for admins: this month against the same days of last
// month and the target, who owes whom today, what falls due in the next 30 days, and the
// last twelve months with their biggest customers and products.
import "server-only";
import { accountBalances, moneyMoves } from "@/lib/admin/accounts/balances";
import {
  otherCostsBetween,
  payables,
  receivables,
  salesBetween,
} from "@/lib/admin/accounts/reports";
import { requireAdmin } from "@/lib/auth/session";
import { dhakaToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import {
  groupItems,
  groupSales,
  marginOf,
  profitOf,
} from "@/lib/reports/figures";
import { moneyExpected } from "@/lib/reports/outlook";
import {
  monthEnd,
  monthLabel,
  monthStart,
  monthsIn,
  sameDaysLastMonth,
} from "@/lib/reports/period";

/** Customers and products listed. */
const TOP = 5;

export async function getMoneyOverview() {
  await requireAdmin();
  const today = dhakaToday();
  const month = today.slice(0, 7);
  const start = monthStart(month);
  const before = sameDaysLastMonth(today);
  const [y, m] = month.split("-");
  // Twelve months: this one and the eleven before it
  const months = monthsIn(`${Number(y) - 1}-${m}-01`, today).slice(-12);
  const from = monthStart(months[0]);
  const to = monthEnd(month);
  const [sales, others, moves, movesBefore, owed, owing, accounts, settings] =
    await Promise.all([
      salesBetween(from, to),
      otherCostsBetween(from, to),
      moneyMoves(start, today),
      moneyMoves(before.from, before.to),
      receivables(),
      payables(),
      accountBalances(),
      prisma.siteSettings.findUnique({
        where: { id: 1 },
        select: { salesTarget: true },
      }),
    ]);
  const now = profitOf(sales, others, start, today);
  const then = profitOf(sales, others, before.from, before.to);
  const customers = groupSales(sales, (s) => ({
    key: s.customerId,
    label: s.customer,
  }));
  /** Bought something whose cost isn't known, so their profit would read too high. */
  const unsure = new Set(
    sales.flatMap((s) =>
      s.lines.some((l) => l.unknown > 0) ? [s.customerId] : [],
    ),
  );
  return {
    today,
    month: monthLabel(month),
    target: settings?.salesTarget ?? 0,
    range: { from, to },
    expected: moneyExpected(
      owed.items,
      owed.rows,
      owing.items,
      accounts.start === null ? null : accounts.total,
      today,
    ),
    topCustomers: customers
      .filter((c) => c.revenue > 0)
      .slice(0, TOP)
      .map((c) => ({
        key: c.key,
        href: `/admin/customers/${c.key}`,
        name: c.label,
        count: c.invoices,
        sales: c.revenue,
        profit: unsure.has(c.key) ? null : c.revenue - c.cost,
      })),
    topProducts: groupItems(sales)
      .filter((i) => i.revenue > 0)
      .slice(0, TOP)
      .map((i) => ({
        key: i.key,
        href: i.productId ? `/admin/products/${i.productId}` : null,
        name: i.name,
        count: i.units,
        sales: i.revenue,
        profit: i.unknown > 0 ? null : i.revenue - i.cost,
      })),
    before,
    sales: { now: now.revenue, before: then.revenue },
    profit: {
      now: now.net,
      before: then.net,
      margin: marginOf(now.net, now.revenue),
      /** Some goods sold this month have no known cost, so profit reads too high. */
      unknown: sales.some(
        (s) => s.day >= start && s.lines.some((l) => l.unknown > 0),
      ),
    },
    received: { now: moves.received, before: movesBefore.received },
    owed: {
      total: owed.total,
      late: owed.late,
      customers: owed.rows.filter((r) => r.total > 0).length,
    },
    owing: { total: owing.total, late: owing.late },
    accounts: {
      total: accounts.total,
      started: accounts.start !== null,
      rows: accounts.accounts
        .filter((a) => a.isActive)
        .map((a) => ({ id: a.id, name: a.name, balance: a.balance })),
    },
    chart: months.map((key) => {
      const r = profitOf(sales, others, monthStart(key), monthEnd(key));
      return { label: monthLabel(key), sales: r.revenue, profit: r.net };
    }),
  };
}

export type MoneyOverview = Awaited<ReturnType<typeof getMoneyOverview>>;

// src/lib/admin/accounts/balances.ts
// What came into and went out of each account, and what's in it.
import "server-only";
import { cache } from "react";
import { moveInfo, moveKinds } from "@/lib/admin/accounts/moves";
import { otherCostsBetween, salesBetween } from "@/lib/admin/accounts/reports";
import { requireAdmin } from "@/lib/auth/session";
import { dayDate, dayOf, dhakaToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { profitOf } from "@/lib/reports/figures";
import { type Period, periodBefore } from "@/lib/reports/period";

export const date = (d: string) => dayDate(d);

/** Before anything was recorded: where counting starts when no date is set. */
export const BEGINNING = "2000-01-01";

/** The key for payments and expenses with no account chosen. */
export const NO_ACCOUNT = "none";

export const takesFrom = moveKinds.filter((k) => moveInfo[k].from);

export const putsInto = moveKinds.filter((k) => moveInfo[k].to);

export const booksStart = cache(async () => {
  await requireAdmin();
  const row = await prisma.siteSettings.findUnique({
    where: { id: 1 },
    select: { booksStart: true },
  });
  return row?.booksStart ? dayOf(row.booksStart) : null;
});

export type Flow = {
  /** From customers, less what was paid back to them. */
  received: number;
  /** To suppliers, less what they paid back. */
  suppliers: number;
  expenses: number;
  /** Transfers, owner, loans, tax, equipment and other income: in less out. */
  other: number;
};

export const netOf = (f: Flow) =>
  f.received - f.suppliers - f.expenses + f.other;

/** What came into and left each account in the range, by account id or NO_ACCOUNT. */
export async function accountFlows(from: string, to: string) {
  await requireAdmin();
  const where = { date: { gte: date(from), lte: date(to) } };
  const [received, paid, spent, out, into, refunds] = await Promise.all([
    prisma.paymentReceived.groupBy({
      by: ["accountId"],
      where,
      _sum: { amount: true, bankCharges: true, taxDeducted: true },
    }),
    prisma.supplierPayment.groupBy({
      by: ["accountId"],
      where,
      _sum: { amountTaka: true },
    }),
    prisma.expense.groupBy({
      by: ["accountId"],
      where,
      _sum: { amount: true },
    }),
    prisma.moneyMove.groupBy({
      by: ["fromId"],
      where: { ...where, kind: { in: takesFrom } },
      _sum: { amount: true, charge: true },
    }),
    prisma.moneyMove.groupBy({
      by: ["toId"],
      where: { ...where, kind: { in: putsInto } },
      _sum: { amount: true },
    }),
    prisma.refund.groupBy({
      by: ["accountId", "kind"],
      where,
      _sum: { amountTaka: true },
    }),
  ]);
  const flows = new Map<string, Flow>();
  const add = (id: string | null, part: Partial<Flow>) => {
    const key = id ?? NO_ACCOUNT;
    const f = flows.get(key) ?? {
      received: 0,
      suppliers: 0,
      expenses: 0,
      other: 0,
    };
    for (const k of Object.keys(part) as (keyof Flow)[]) f[k] += part[k] ?? 0;
    flows.set(key, f);
  };
  // What the bank or the customer kept back never reached the account
  for (const { accountId, _sum: s } of received)
    add(accountId, {
      received: (s.amount ?? 0) - (s.bankCharges ?? 0) - (s.taxDeducted ?? 0),
    });
  for (const r of paid) add(r.accountId, { suppliers: r._sum.amountTaka ?? 0 });
  for (const r of refunds)
    add(r.accountId, {
      [r.kind === "CUSTOMER" ? "received" : "suppliers"]: -(
        r._sum.amountTaka ?? 0
      ),
    });
  for (const r of spent) add(r.accountId, { expenses: r._sum.amount ?? 0 });
  for (const { fromId, _sum: s } of out)
    add(fromId, { other: -(s.amount ?? 0) - (s.charge ?? 0) });
  for (const r of into) add(r.toId, { other: r._sum.amount ?? 0 });
  return flows;
}

/** What came into and left each account in the range, everything included. */
export async function moneyMoves(from: string, to: string) {
  await requireAdmin();
  const [accounts, flows] = await Promise.all([
    prisma.moneyAccount.findMany({
      orderBy: [{ position: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    accountFlows(from, to),
  ]);
  const rows = [
    ...accounts,
    { id: NO_ACCOUNT, name: "No account chosen" },
  ].flatMap((a) => {
    const flow = flows.get(a.id);
    return flow ? [{ ...a, ...flow, change: netOf(flow) }] : [];
  });
  const total = (k: keyof Flow | "change") =>
    rows.reduce((n, r) => n + r[k], 0);
  return {
    rows,
    received: total("received"),
    suppliers: total("suppliers"),
    expenses: total("expenses"),
    other: total("other"),
    change: total("change"),
  };
}

/** Every account with what's in it at the end of `day`. */
export async function accountBalances(day = dhakaToday()) {
  await requireAdmin();
  const start = await booksStart();
  const [accounts, flows] = await Promise.all([
    prisma.moneyAccount.findMany({
      orderBy: [{ isActive: "desc" }, { position: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        kind: true,
        details: true,
        isActive: true,
        openingBalance: true,
      },
    }),
    accountFlows(start ?? BEGINNING, day),
  ]);
  const rows = accounts.map(({ openingBalance, ...a }) => {
    const f = flows.get(a.id);
    return {
      ...a,
      opening: openingBalance,
      balance: openingBalance + (f ? netOf(f) : 0),
    };
  });
  const loose = flows.get(NO_ACCOUNT);
  /** Moved with no account chosen; null when there's nothing like that. */
  const unplaced = loose
    ? {
        net: netOf(loose),
        in:
          Math.max(0, loose.received) +
          Math.max(0, -loose.suppliers) +
          Math.max(0, loose.other),
        out:
          Math.max(0, -loose.received) +
          Math.max(0, loose.suppliers) +
          loose.expenses +
          Math.max(0, -loose.other),
      }
    : null;
  return {
    day,
    start,
    accounts: rows,
    unplaced,
    total: rows.reduce((n, a) => n + a.balance, 0) + (unplaced?.net ?? 0),
    opening: rows.reduce((n, a) => n + a.opening, 0),
  };
}

/**
 * Sales and profit of the dates a period is compared with. Null when they begin before the
 * books do: half a record would look like growth.
 */
export async function figuresBefore(period: Period) {
  await requireAdmin();
  const before = periodBefore(period);
  const start = await booksStart();
  if (start && before.from < start) return null;
  const [sales, others] = await Promise.all([
    salesBetween(before.from, before.to),
    otherCostsBetween(before.from, before.to),
  ]);
  if (!sales.length) return null;
  const { revenue, net } = profitOf(sales, others, before.from, before.to);
  return { name: before.name, revenue, net };
}

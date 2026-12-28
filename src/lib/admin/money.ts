// src/lib/admin/money.ts
// Account balances and statements, money movements, and the balance sheet. Nothing is stored:
// a balance is the opening balance plus everything dated from the day the books start, so
// correcting a payment or expense corrects it. Admins only: every exported read checks.
import "server-only";
import { cache } from "react";
import { requireAdmin } from "@/lib/auth/session";
import {
  isMoveKind,
  type MoneyMoveValues,
  type MoveKind,
  moveInfo,
  moveKinds,
  type StartValues,
} from "@/lib/money/moves";
import { prisma } from "@/lib/prisma";
import { addDays, dayOf, dhakaToday } from "@/lib/quotations/dates";
import { balanceSheet, loansOf, type Position } from "@/lib/reports/balance";
import { profitOf } from "@/lib/reports/figures";
import { type Period, periodBefore } from "@/lib/reports/period";
import { activeMoneyAccounts } from "./money-accounts";
import {
  costSelect,
  landedLines,
  orderLineCosts,
  stockCosts,
} from "./purchase-costs";
import { PAGE_SIZE } from "./queries";
import { GONE_OUT, otherCostsBetween, salesBetween, USED_UP } from "./reports";

const UUID = /^[0-9a-f-]{36}$/i;
const date = (d: string) => new Date(`${d}T00:00:00Z`);
/** Before anything was recorded: where counting starts when no date is set. */
const BEGINNING = "2000-01-01";
/** The key for payments and expenses with no account chosen. */
export const NO_ACCOUNT = "none";

const takesFrom = moveKinds.filter((k) => moveInfo[k].from);
const putsInto = moveKinds.filter((k) => moveInfo[k].to);

export const booksStart = cache(async () => {
  await requireAdmin();
  const row = await prisma.siteSettings.findUnique({
    where: { id: 1 },
    select: { booksStart: true },
  });
  return row?.booksStart ? dayOf(row.booksStart) : null;
});

/* ----------------------------------------------------------- balances */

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

export type StatementRow = {
  key: string;
  day: string;
  label: string;
  detail: string;
  href: string;
  /** In (+) or out (−). */
  amount: number;
  balance: number;
};

/** Everything that went through one account, oldest first, with the balance after each. */
export async function accountStatement(id: string, from: string, to: string) {
  await requireAdmin();
  const loose = id === NO_ACCOUNT;
  if (!loose && !UUID.test(id)) return null;
  const [account, start] = await Promise.all([
    loose
      ? null
      : prisma.moneyAccount.findUnique({
          where: { id },
          select: {
            id: true,
            name: true,
            kind: true,
            details: true,
            isActive: true,
            openingBalance: true,
          },
        }),
    booksStart(),
  ]);
  if (!loose && !account) return null;
  const accountId = loose ? null : id;
  // Nothing before the books start went through this balance
  const first = start && start > from ? start : from;
  const where = { date: { gte: date(first), lte: date(to) } };
  const [before, received, paid, spent, moves, refunds] = await Promise.all([
    accountFlows(start ?? BEGINNING, addDays(first, -1)),
    prisma.paymentReceived.findMany({
      where: { ...where, accountId },
      select: {
        id: true,
        number: true,
        date: true,
        createdAt: true,
        amount: true,
        bankCharges: true,
        taxDeducted: true,
        mode: true,
        reference: true,
        customer: { select: { name: true, company: true } },
      },
    }),
    prisma.supplierPayment.findMany({
      where: { ...where, accountId },
      select: {
        id: true,
        number: true,
        date: true,
        createdAt: true,
        amountTaka: true,
        mode: true,
        reference: true,
        supplier: { select: { name: true } },
      },
    }),
    prisma.expense.findMany({
      where: { ...where, accountId },
      select: {
        id: true,
        number: true,
        date: true,
        createdAt: true,
        amount: true,
        category: true,
        payee: true,
        reference: true,
      },
    }),
    prisma.moneyMove.findMany({
      where: {
        ...where,
        OR: [
          { kind: { in: takesFrom }, fromId: accountId },
          { kind: { in: putsInto }, toId: accountId },
        ],
      },
      include: {
        from: { select: { name: true } },
        to: { select: { name: true } },
      },
    }),
    prisma.refund.findMany({
      where: { ...where, accountId },
      select: {
        id: true,
        number: true,
        kind: true,
        date: true,
        createdAt: true,
        amountTaka: true,
        mode: true,
        reference: true,
        customer: { select: { name: true, company: true } },
        supplier: { select: { name: true } },
      },
    }),
  ]);
  const join = (...parts: (string | null | false)[]) =>
    parts.filter(Boolean).join(" · ");
  const taka = (n: number) => `৳${n.toLocaleString("en-IN")}`;
  const entries = [
    ...received.map((p) => ({
      key: p.id,
      date: p.date,
      at: p.createdAt,
      label: p.customer.company || p.customer.name,
      detail: join(
        `Received, ${p.number}`,
        p.mode,
        p.reference,
        p.bankCharges > 0 && `less ${taka(p.bankCharges)} bank charges`,
        p.taxDeducted > 0 && `less ${taka(p.taxDeducted)} VAT/AIT kept back`,
      ),
      href: `/admin/payments/${p.id}`,
      amount: p.amount - p.bankCharges - p.taxDeducted,
    })),
    ...paid.map((p) => ({
      key: p.id,
      date: p.date,
      at: p.createdAt,
      label: p.supplier.name,
      detail: join(`Paid, ${p.number}`, p.mode, p.reference),
      href: `/admin/supplier-payments/${p.id}`,
      amount: -p.amountTaka,
    })),
    ...spent.map((e) => ({
      key: e.id,
      date: e.date,
      at: e.createdAt,
      label: e.category,
      detail: join(`Expense, ${e.number}`, e.payee, e.reference),
      href: `/admin/expenses/${e.id}`,
      amount: -e.amount,
    })),
    ...refunds.map((r) => ({
      key: r.id,
      date: r.date,
      at: r.createdAt,
      label:
        r.supplier?.name || r.customer?.company || r.customer?.name || "Refund",
      detail: join(
        r.kind === "CUSTOMER"
          ? `Refund to customer, ${r.number}`
          : `Refund from supplier, ${r.number}`,
        r.mode,
        r.reference,
      ),
      href: `/admin/refunds/${r.id}`,
      amount: r.kind === "CUSTOMER" ? -r.amountTaka : r.amountTaka,
    })),
    ...moves.flatMap((m) => {
      const row = {
        key: m.id,
        date: m.date,
        at: m.createdAt,
        label: m.kind === "TRANSFER" ? "Transfer" : moveInfo[m.kind].label,
        href: `/admin/money/moves/${m.id}`,
      };
      const rows = [];
      if (moveInfo[m.kind].from && m.fromId === accountId)
        rows.push({
          ...row,
          key: `${m.id}-out`,
          detail: join(
            m.to && `To ${m.to.name}`,
            m.party,
            m.reference,
            m.charge > 0 && `with ${taka(m.charge)} bank charge`,
          ),
          amount: -m.amount - m.charge,
        });
      if (moveInfo[m.kind].to && m.toId === accountId)
        rows.push({
          ...row,
          key: `${m.id}-in`,
          detail: join(m.from && `From ${m.from.name}`, m.party, m.reference),
          amount: m.amount,
        });
      return rows;
    }),
  ].sort(
    (a, b) =>
      a.date.getTime() - b.date.getTime() || a.at.getTime() - b.at.getTime(),
  );
  const earlier = before.get(id);
  const opening =
    (account?.openingBalance ?? 0) + (earlier ? netOf(earlier) : 0);
  let balance = opening;
  const rows: StatementRow[] = entries.map(({ date: d, at, ...e }) => {
    balance += e.amount;
    return { ...e, day: dayOf(d), balance };
  });
  return {
    name: account?.name ?? "No account chosen",
    kind: account?.kind ?? null,
    details: account?.details ?? null,
    isActive: account?.isActive ?? true,
    start,
    from: first,
    to,
    opening,
    rows,
    in: rows.reduce((n, r) => n + Math.max(0, r.amount), 0),
    out: rows.reduce((n, r) => n + Math.max(0, -r.amount), 0),
    closing: balance,
  };
}

/* ---------------------------------------------------- movements, forms */

export async function listMoneyMoves(params: { kind?: string; page?: string }) {
  await requireAdmin();
  const kind = isMoveKind(params.kind) ? params.kind : undefined;
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const [rows, counts] = await Promise.all([
    prisma.moneyMove.findMany({
      where: kind ? { kind } : {},
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        from: { select: { name: true } },
        to: { select: { name: true } },
      },
    }),
    prisma.moneyMove.groupBy({ by: ["kind"], _count: true }),
  ]);
  const byKind = Object.fromEntries(
    counts.map((c) => [c.kind, c._count]),
  ) as Partial<Record<MoveKind, number>>;
  const total = kind
    ? (byKind[kind] ?? 0)
    : counts.reduce((n, c) => n + c._count, 0);
  return {
    rows,
    counts: byKind,
    kind,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

/** The form: blank for a kind, or an edit. */
export async function moneyMoveValues(from: {
  id?: string;
  kind?: string;
  account?: string;
}): Promise<MoneyMoveValues | null> {
  await requireAdmin();
  const [active, start] = await Promise.all([
    activeMoneyAccounts(),
    booksStart(),
  ]);
  const accounts: MoneyMoveValues["accounts"] = active.map((a) => ({
    id: a.id,
    name: a.name,
  }));
  if (from.id) {
    if (!UUID.test(from.id)) return null;
    const m = await prisma.moneyMove.findUnique({
      where: { id: from.id },
      include: {
        from: { select: { id: true, name: true } },
        to: { select: { id: true, name: true } },
      },
    });
    if (!m) return null;
    // An account switched off since still has to show
    for (const a of [m.from, m.to])
      if (a && !accounts.some((x) => x.id === a.id)) accounts.push(a);
    return {
      id: m.id,
      kind: m.kind,
      date: dayOf(m.date),
      amount: m.amount,
      charge: m.charge,
      fromId: m.fromId,
      toId: m.toId,
      party: m.party ?? "",
      reference: m.reference ?? "",
      notes: m.notes ?? "",
      accounts,
      start,
    };
  }
  const { accounts: balances } = await accountBalances();
  for (const a of accounts)
    a.balance = balances.find((b) => b.id === a.id)?.balance;
  const chosen =
    accounts.find((a) => a.id === from.account)?.id ?? accounts[0]?.id ?? null;
  return {
    id: null,
    kind: isMoveKind(from.kind) ? from.kind : "TRANSFER",
    date: dhakaToday(),
    amount: 0,
    charge: 0,
    fromId: chosen,
    toId: accounts.find((a) => a.id !== chosen)?.id ?? null,
    party: "",
    reference: "",
    notes: "",
    accounts,
    start,
  };
}

export async function startValues(): Promise<StartValues> {
  await requireAdmin();
  const { accounts, start } = await accountBalances();
  return {
    start,
    today: dhakaToday(),
    accounts: accounts.map((a) => ({
      id: a.id,
      name: a.name,
      opening: a.opening,
      isActive: a.isActive,
    })),
  };
}

/* ------------------------------------------------------ balance sheet */

const total = <T>(rows: T[], of: (r: T) => number) =>
  rows.reduce((n, r) => n + of(r), 0);

/**
 * What the business had and owed at the end of `day`, and how that came about since the
 * books started. Every document counts on its own date, so an old date gives that day's
 * position (goods at today's known cost). Never earlier than the day the books start.
 */
export async function balanceSheetAt(asked: string) {
  await requireAdmin();
  const start = await booksStart();
  const day = start && asked < start ? start : asked;
  const from = start ?? BEGINNING;
  const before = addDays(from, -1);
  const upTo = { lte: date(day) };

  const [
    balances,
    sales,
    others,
    payments,
    purchases,
    supplierPayments,
    changes,
    sent,
    moves,
    refunds,
  ] = await Promise.all([
    accountBalances(day),
    salesBetween(BEGINNING, day),
    otherCostsBetween(from, day),
    prisma.paymentReceived.findMany({
      where: { date: upTo },
      select: {
        date: true,
        amount: true,
        taxDeducted: true,
        allocations: { select: { invoiceId: true, amount: true } },
      },
    }),
    prisma.purchase.findMany({
      where: { status: { not: "CANCELLED" } },
      select: {
        id: true,
        status: true,
        orderDate: true,
        receivedDate: true,
        billNumber: true,
        billDate: true,
        ...costSelect,
        costs: { select: { date: true, amount: true } },
      },
    }),
    prisma.supplierPayment.findMany({
      where: { date: upTo },
      select: {
        date: true,
        amountTaka: true,
        allocations: { select: { purchaseId: true, amountTaka: true } },
      },
    }),
    prisma.stockAdjustment.findMany({
      where: { date: upTo },
      select: {
        productId: true,
        date: true,
        quantity: true,
        reason: true,
        creditNoteId: true,
      },
    }),
    prisma.deliveryItem.findMany({
      where: { delivery: { status: { in: [...GONE_OUT] }, date: upTo } },
      select: {
        productId: true,
        orderItemId: true,
        quantity: true,
        delivery: { select: { date: true, orderId: true } },
      },
    }),
    prisma.moneyMove.findMany({
      where: { date: upTo },
      select: { kind: true, date: true, amount: true, party: true },
    }),
    prisma.refund.findMany({
      where: { date: upTo },
      select: {
        kind: true,
        date: true,
        amountTaka: true,
        allocations: { select: { amountTaka: true } },
      },
    }),
  ]);

  const bought = purchases.map((p) => {
    const received =
      p.status === "RECEIVED" ? dayOf(p.receivedDate ?? p.orderDate) : null;
    const billed =
      p.billNumber && p.status !== "DRAFT"
        ? dayOf(p.billDate ?? p.orderDate)
        : null;
    // Goods sent back count as never bought (see landedLines)
    const { goods, lines } = landedLines(p);
    return {
      id: p.id,
      received,
      /** Owed to the supplier from this day: the goods or the bill, whichever came first. */
      owed: [received, billed].filter((d) => d !== null).sort()[0] ?? null,
      goods,
      costs: p.costs.map((c) => ({ day: dayOf(c.date), amount: c.amount })),
      items: lines,
    };
  });
  /** A credit note already says these went back to a supplier. */
  const shelfChanges = changes.filter(
    (c) => !(c.creditNoteId && c.reason === "SUPPLIER_RETURN"),
  );
  const productIds = [
    ...bought.flatMap((p) => p.items.map((i) => i.productId)),
    ...changes.map((c) => c.productId),
    ...sent.map((s) => s.productId),
  ].filter((id) => id !== null);
  const [costs, orderCosts] = await Promise.all([
    stockCosts(productIds, true),
    orderLineCosts(sent.flatMap((s) => s.delivery.orderId ?? [])),
  ]);
  const costOf = (id: string) => costs.get(id) ?? 0;
  const lineUnit = new Map(
    [...orderCosts.values()]
      .flat()
      .map((l) => [l.id, l.quantity ? l.cost / l.quantity : 0]),
  );

  const uncosted = new Set<string>();
  const positionAt = (at: string, money: number): Position => {
    const by = (d: Date | string | null) => d !== null && dayOf(d) <= at;

    // Customers
    const invoiced = new Map(
      sales.filter((s) => by(s.day)).map((s) => [s.id, s.total]),
    );
    let customerAdvances = 0;
    let kept = 0;
    for (const p of payments.filter((p) => by(p.date))) {
      customerAdvances += p.amount;
      kept += p.taxDeducted;
      for (const a of p.allocations) {
        const left = invoiced.get(a.invoiceId);
        if (left === undefined) continue; // for an invoice dated later
        invoiced.set(a.invoiceId, left - a.amount);
        customerAdvances -= a.amount;
      }
    }
    const back = refunds.filter((r) => by(r.date));
    customerAdvances -= total(
      back.filter((r) => r.kind === "CUSTOMER"),
      (r) => r.amountTaka,
    );

    // Suppliers
    const bills = new Map(
      bought.filter((p) => by(p.owed)).map((p) => [p.id, p.goods]),
    );
    let supplierAdvances = 0;
    for (const p of supplierPayments.filter((p) => by(p.date))) {
      supplierAdvances += p.amountTaka;
      for (const a of p.allocations) {
        const left = bills.get(a.purchaseId);
        if (left === undefined) continue; // for goods still to come
        bills.set(a.purchaseId, left - a.amountTaka);
        supplierAdvances -= a.amountTaka;
      }
    }
    supplierAdvances -= total(
      back.filter((r) => r.kind === "SUPPLIER"),
      (r) => total(r.allocations, (a) => a.amountTaka),
    );

    // Goods
    const shelf = new Map<string, number>();
    const move = (id: string | null, n: number) => {
      if (id) shelf.set(id, (shelf.get(id) ?? 0) + n);
    };
    let onTheWay = 0;
    let importCostsOwed = 0;
    for (const p of bought) {
      const paid = total(
        p.costs.filter((c) => by(c.day)),
        (c) => c.amount,
      );
      if (by(p.received)) {
        for (const i of p.items) move(i.productId, i.quantity);
        importCostsOwed += total(p.costs, (c) => c.amount) - paid;
      } else onTheWay += (by(p.owed) ? p.goods : 0) + paid;
    }
    for (const c of shelfChanges) if (by(c.date)) move(c.productId, c.quantity);
    /** Cost of goods sent, less the cost already counted on invoices, by order. */
    const ahead = new Map<string, number>();
    const count = (key: string, n: number) =>
      ahead.set(key, (ahead.get(key) ?? 0) + n);
    for (const s of sent) {
      if (!by(s.delivery.date)) continue;
      move(s.productId, -s.quantity);
      const unit =
        (s.orderItemId ? lineUnit.get(s.orderItemId) : undefined) ??
        (s.productId ? costOf(s.productId) : 0);
      // Without an order it's the customer's own equipment, going back
      if (s.delivery.orderId) count(s.delivery.orderId, unit * s.quantity);
    }
    // Goods back on the shelf are neither sent nor invoiced any more
    for (const s of sales)
      if (by(s.day))
        count(s.orderId ?? s.creditOf ?? s.id, -s.cost - s.backCost);
    const gaps = [...ahead.values()].map(Math.round);
    const stocked = [...shelf].filter(([, n]) => n > 0);
    for (const [id] of stocked) if (!costs.get(id)) uncosted.add(id);

    // Everything else
    const did = (kind: MoveKind) =>
      total(
        moves.filter((m) => m.kind === kind && by(m.date)),
        (m) => m.amount,
      );
    return {
      money,
      customersOwe: total([...invoiced.values()], (n) => n),
      customerAdvances,
      suppliersOwed: total([...bills.values()], (n) => n),
      supplierAdvances,
      importCostsOwed,
      shelf: Math.round(total(stocked, ([id, n]) => n * costOf(id))),
      onTheWay,
      sentNotInvoiced: total(gaps, (n) => Math.max(0, n)),
      invoicedNotSent: total(gaps, (n) => Math.max(0, -n)),
      tax:
        total(
          sales.filter((s) => by(s.day)),
          (s) => s.vat + s.ait,
        ) -
        kept -
        did("TAX_PAID"),
      loans: loansOf(
        moves
          .filter(
            (m) =>
              by(m.date) && (m.kind === "LOAN_IN" || m.kind === "LOAN_OUT"),
          )
          .map((m) => ({
            party: m.party,
            amount: m.kind === "LOAN_IN" ? m.amount : -m.amount,
          })),
      ),
      equipment: did("ASSET_BOUGHT") - did("ASSET_SOLD") - did("ASSET_WORN"),
    };
  };

  const opening = positionAt(before, balances.opening);
  uncosted.clear();
  const now = positionAt(day, balances.total);
  const since = moves.filter((m) => dayOf(m.date) >= from);
  const owner = (kind: MoveKind) =>
    total(
      since.filter((m) => m.kind === kind),
      (m) => m.amount,
    );
  const inBooks = sales.filter((s) => s.day >= from);
  return {
    day,
    start,
    accounts: balances.accounts.filter((a) => a.balance),
    unplaced: balances.unplaced,
    uncosted: uncosted.size,
    unknown: inBooks.filter((s) => s.lines.some((l) => l.unknown > 0)).length,
    ...balanceSheet(opening, now, {
      ownerIn: owner("OWNER_IN"),
      ownerOut: owner("OWNER_OUT"),
      profit: profitOf(sales, others, from, day).net,
      counted: Math.round(
        total(
          changes.filter(
            (c) =>
              dayOf(c.date) >= from &&
              // Part of a credit note: in the profit or the purchase's cost
              !c.creditNoteId &&
              !(USED_UP as readonly string[]).includes(c.reason),
          ),
          (c) => c.quantity * costOf(c.productId),
        ),
      ),
    }),
  };
}

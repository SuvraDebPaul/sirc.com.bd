// src/lib/admin/accounts/money.ts
// Account balances and statements, money movements, and the balance sheet. Nothing is stored:
// a balance is the opening balance plus everything dated from the day the books start, so
// correcting a payment or expense corrects it. Admins only: every exported read checks.
import { PAGE_SIZE } from "@/lib/admin/shared/list-params";
import { pageNumber } from "@/lib/admin/shared/list-query";
import "server-only";
import { activeMoneyAccounts } from "@/lib/admin/accounts/money-accounts";
import {
  isMoveKind,
  type MoneyMoveValues,
  type MoveKind,
  moveInfo,
  type StartValues,
} from "@/lib/admin/accounts/moves";
import {
  GONE_OUT,
  otherCostsBetween,
  salesBetween,
  USED_UP,
} from "@/lib/admin/accounts/reports";
import {
  costSelect,
  landedLines,
  orderLineCosts,
  stockCosts,
} from "@/lib/admin/purchases/purchase-costs";
import { requireAdmin } from "@/lib/auth/session";
import { addDays, dayOf, dhakaToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { balanceSheet, loansOf, type Position } from "@/lib/reports/balance";
import { profitOf } from "@/lib/reports/figures";
import {
  accountBalances,
  accountFlows,
  BEGINNING,
  booksStart,
  date,
  NO_ACCOUNT,
  netOf,
  putsInto,
  takesFrom,
} from "./balances";

const UUID = /^[0-9a-f-]{36}$/i;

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

export async function listMoneyMoves(params: { kind?: string; page?: string }) {
  await requireAdmin();
  const kind = isMoveKind(params.kind) ? params.kind : undefined;
  const page = pageNumber(params.page);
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

export const total = <T>(rows: T[], of: (r: T) => number) =>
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

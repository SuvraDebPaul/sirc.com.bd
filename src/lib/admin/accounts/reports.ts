// src/lib/admin/accounts/reports.ts
// Reads for the business reports, worked out from the documents each time, so correcting an
// invoice, bill or expense corrects the report. Admins only: every function checks.
//
// A sale counts on its invoice date (drafts and void invoices don't), without VAT and AIT.
// A credit note is a sale below zero on its own date. Import costs are part of what the goods cost, so they're left out of the running costs.
import { formatPhone } from "@/lib/forms/phone";
import "server-only";
import type { Prisma } from "@db/client";
import { cache } from "react";
import {
  costSelect,
  landedLines,
  orderAndStockCosts,
  stockCosts,
} from "@/lib/admin/purchases/purchase-costs";
import { supplierPeople } from "@/lib/admin/purchases/suppliers";
import { purchaseIsPayable } from "@/lib/admin/shared/labels";
import { listStock } from "@/lib/admin/stock/stock";
import { requireAdmin } from "@/lib/auth/session";
import { shownName } from "@/lib/catalog/naming";
import { dayDate, dayOf, dhakaToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { purchaseDue } from "@/lib/purchases/money";
import {
  ageing,
  costInvoices,
  type OpenItem,
  type OtherCost,
  type Sale,
} from "@/lib/reports/figures";
import { stockReasonName } from "@/lib/stock/stock";

const date = (d: string) => dayDate(d);
const between = (from: string, to: string) => ({
  gte: date(from),
  lte: date(to),
});
const nameOf = (c: { name: string; company: string | null }) =>
  c.company || c.name;

const live = {
  status: { in: ["SENT", "PARTIALLY_PAID", "PAID"] },
} satisfies Prisma.InvoiceWhereInput;

/* ------------------------------------------------------ sales and profit */

const saleSelect = {
  id: true,
  number: true,
  invoiceDate: true,
  name: true,
  company: true,
  subtotal: true,
  discount: true,
  vatAmount: true,
  vatIncluded: true,
  aitAmount: true,
  total: true,
  orderId: true,
  quotation: { select: { orderId: true } },
  customer: { select: { id: true, name: true, company: true } },
  signedBy: { select: { name: true } },
  createdBy: { select: { name: true } },
  items: {
    orderBy: { position: "asc" },
    select: {
      id: true,
      productId: true,
      name: true,
      brand: true,
      model: true,
      quantity: true,
      lineTotal: true,
      creditItems: {
        where: { goods: { not: "NONE" } },
        select: { quantity: true },
      },
    },
  },
} as const satisfies Prisma.InvoiceSelect;

type SaleRow = Prisma.InvoiceGetPayload<{ select: typeof saleSelect }>;

/** The part of its price that is VAT, when the prices had VAT in them. */
const includedPart = (i: SaleRow) => {
  const gross = i.total - i.vatAmount - i.aitAmount;
  return gross > 0 ? i.vatIncluded / gross : 0;
};

/** An invoice made straight from a quotation still belongs to that quotation's order. */
const orderOf = (i: SaleRow) => i.orderId ?? i.quotation?.orderId ?? null;

/** Invoices and credit notes dated in the range, with what their goods cost. */
export const salesBetween = cache(
  async (from: string, to: string): Promise<Sale[]> => {
    await requireAdmin();
    const [sold, notes] = await Promise.all([
      prisma.invoice.findMany({
        where: { ...live, invoiceDate: between(from, to) },
        orderBy: [{ invoiceDate: "asc" }, { number: "asc" }],
        select: saleSelect,
      }),
      prisma.creditNote.findMany({
        where: { kind: "CUSTOMER", date: between(from, to) },
        orderBy: [{ date: "asc" }, { number: "asc" }],
        select: {
          id: true,
          number: true,
          date: true,
          net: true,
          vatAmount: true,
          aitAmount: true,
          total: true,
          items: {
            orderBy: { position: "asc" },
            select: {
              invoiceItemId: true,
              invoiceItem: { select: { brand: true, model: true } },
              name: true,
              productId: true,
              quantity: true,
              amount: true,
              goods: true,
            },
          },
          invoice: { select: saleSelect },
        },
      }),
    ]);
    // Credited invoices from before the range are needed for what their goods cost
    const wanted = [
      ...new Map(
        [...sold, ...notes.flatMap((n) => (n.invoice ? [n.invoice] : []))].map(
          (i) => [i.id, i],
        ),
      ).values(),
    ];
    const orderIds = [
      ...new Set(
        wanted.flatMap((i) => {
          const id = orderOf(i);
          return id ? [id] : [];
        }),
      ),
    ];
    // An order invoiced in parts: its other invoices use up the order's units too
    const related = orderIds.length
      ? await prisma.invoice.findMany({
          where: {
            ...live,
            id: { notIn: wanted.map((i) => i.id) },
            OR: [
              { orderId: { in: orderIds } },
              { orderId: null, quotation: { orderId: { in: orderIds } } },
            ],
          },
          select: saleSelect,
        })
      : [];
    const all = [...wanted, ...related].sort(
      (a, b) =>
        a.invoiceDate.getTime() - b.invoiceDate.getTime() ||
        a.number.localeCompare(b.number),
    );
    const { orders, stock } = await orderAndStockCosts(
      orderIds,
      wanted.flatMap((i) => i.items.flatMap((l) => l.productId ?? [])),
    );
    const costs = costInvoices(
      all.map((i) => ({
        id: i.id,
        orderId: orderOf(i),
        lines: i.items.map((l) => ({
          ...l,
          undone: l.creditItems.reduce((n, c) => n + c.quantity, 0),
        })),
      })),
      orders,
      stock,
    );
    const who = (i: SaleRow) => ({
      orderId: orderOf(i),
      customerId: i.customer.id,
      customer: nameOf(i.customer),
      salesperson: i.signedBy?.name ?? i.createdBy?.name ?? "Not set",
    });
    const invoices = sold.map((i): Sale => {
      const lineCosts = costs.get(i.id) ?? [];
      const keep = i.subtotal > 0 ? 1 - i.discount / i.subtotal : 1;
      const lines = i.items.map(
        ({ creditItems: _c, id: _id, brand, model, ...l }, n) => ({
          ...l,
          name: shownName(l.name, brand, model),
          ...(lineCosts[n] ?? { cost: 0, unknown: l.quantity }),
          net: Math.round(l.lineTotal * keep * (1 - includedPart(i))),
        }),
      );
      return {
        id: i.id,
        number: i.number,
        day: dayOf(i.invoiceDate),
        creditOf: null,
        backCost: 0,
        ...who(i),
        revenue: i.total - i.vatAmount - i.aitAmount - i.vatIncluded,
        vat: i.vatAmount + i.vatIncluded,
        ait: i.aitAmount,
        total: i.total,
        cost: lines.reduce((n, l) => n + l.cost, 0),
        lines,
      };
    });
    const credits = notes.flatMap((c): Sale[] => {
      const inv = c.invoice;
      if (!inv) return [];
      const lineCosts = costs.get(inv.id) ?? [];
      /** What these units cost when they were invoiced. */
      const costOf = (item: (typeof c.items)[number]) => {
        const at = inv.items.findIndex((l) => l.id === item.invoiceItemId);
        const line = inv.items[at];
        return item.goods !== "NONE" && line?.quantity
          ? Math.round(
              ((lineCosts[at]?.cost ?? 0) * item.quantity) / line.quantity,
            )
          : 0;
      };
      const inside = Math.round(Number(c.net) * includedPart(inv));
      const lines = c.items
        .filter((l) => l.invoiceItemId)
        .map((l) => ({
          productId: l.productId,
          name: shownName(l.name, l.invoiceItem?.brand, l.invoiceItem?.model),
          quantity: l.goods === "NONE" ? 0 : -l.quantity,
          lineTotal: -Number(l.amount),
          net: -Math.round(Number(l.amount) * (1 - includedPart(inv))),
          cost: -costOf(l),
          unknown: 0,
        }));
      return [
        {
          id: c.id,
          number: c.number,
          day: dayOf(c.date),
          creditOf: inv.id,
          backCost: c.items.reduce(
            (n, l) => n + (l.goods === "BACK" ? costOf(l) : 0),
            0,
          ),
          ...who(inv),
          revenue: -(Number(c.net) - inside),
          vat: -(Number(c.vatAmount) + inside),
          ait: -Number(c.aitAmount),
          total: -Number(c.total),
          cost: lines.reduce((n, l) => n + l.cost, 0),
          lines,
        },
      ];
    });
    return [...invoices, ...credits].sort((a, b) => a.day.localeCompare(b.day));
  },
);

/** Stock that left without being sold: a cost. */
export const USED_UP = ["DAMAGED", "LOST", "OWN_USE"] as const;
/** Challans whose goods have left. */
export const GONE_OUT = ["DISPATCHED", "DELIVERED"] as const;

/** What was spent in the range besides the goods themselves, and income besides sales. */
export const otherCostsBetween = cache(
  async (from: string, to: string): Promise<OtherCost[]> => {
    await requireAdmin();
    const [expenses, charges, gone, moves, refunds, sentBack] =
      await Promise.all([
        prisma.expense.findMany({
          where: { date: between(from, to), purchaseId: null },
          select: { date: true, category: true, amount: true, orderId: true },
        }),
        prisma.paymentReceived.findMany({
          where: { date: between(from, to), bankCharges: { gt: 0 } },
          select: { date: true, bankCharges: true },
        }),
        prisma.stockAdjustment.findMany({
          where: {
            date: between(from, to),
            reason: { in: [...USED_UP] },
            quantity: { lt: 0 },
          },
          select: { date: true, reason: true, quantity: true, productId: true },
        }),
        prisma.moneyMove.findMany({
          where: {
            date: between(from, to),
            OR: [
              { kind: { in: ["OTHER_IN", "ASSET_WORN"] } },
              { charge: { gt: 0 } },
            ],
          },
          select: { date: true, kind: true, amount: true, charge: true },
        }),
        prisma.refund.findMany({
          where: { kind: "SUPPLIER", date: between(from, to) },
          select: {
            date: true,
            amountTaka: true,
            allocations: { select: { amountTaka: true } },
          },
        }),
        prisma.purchase.findMany({
          where: {
            status: "RECEIVED",
            credited: { gt: 0 },
            OR: [
              { receivedDate: between(from, to) },
              { receivedDate: null, orderDate: between(from, to) },
            ],
          },
          select: { ...costSelect, receivedDate: true, orderDate: true },
        }),
      ]);
    const cost = await stockCosts(
      gone.map((g) => g.productId),
      true,
    );
    return [
      ...expenses.map((e) => ({
        day: dayOf(e.date),
        kind: e.orderId ? ("DEAL" as const) : ("RUNNING" as const),
        label: e.category,
        amount: e.amount,
      })),
      ...charges.map((c) => ({
        day: dayOf(c.date),
        kind: "BANK" as const,
        label: "Bank charges",
        amount: c.bankCharges,
      })),
      ...gone.map((g) => ({
        day: dayOf(g.date),
        kind: "STOCK" as const,
        label: stockReasonName[g.reason],
        amount: Math.round(-g.quantity * (cost.get(g.productId) ?? 0)),
      })),
      // Paid back in another currency: worth more or less taka than when it was paid
      ...refunds.map((r) => ({
        day: dayOf(r.date),
        kind: "EXCHANGE" as const,
        label: "Exchange difference",
        amount:
          r.allocations.reduce((n, a) => n + a.amountTaka, 0) - r.amountTaka,
      })),
      // Everything went back, and it still cost something: freight, or not credited in full
      ...sentBack.map((p) => ({
        day: dayOf(p.receivedDate ?? p.orderDate),
        kind: "STOCK" as const,
        label: "Costs of goods sent back",
        amount: landedLines(p).lost,
      })),
      ...moves.map((m) => {
        const day = dayOf(m.date);
        return m.kind === "OTHER_IN"
          ? {
              day,
              kind: "INCOME" as const,
              label: "Other income",
              amount: m.amount,
            }
          : m.kind === "ASSET_WORN"
            ? {
                day,
                kind: "RUNNING" as const,
                label: "Equipment worth less",
                amount: m.amount,
              }
            : {
                day,
                kind: "BANK" as const,
                label: "Bank charges",
                amount: m.charge,
              };
      }),
    ];
  },
);

/** Import costs recorded in the range: shown as a note, since they're in the goods' cost. */
export async function importCostsBetween(from: string, to: string) {
  await requireAdmin();
  const r = await prisma.expense.aggregate({
    where: { date: between(from, to), purchaseId: { not: null } },
    _sum: { amount: true },
  });
  return r._sum.amount ?? 0;
}

/** Delivered orders with no invoice: sales the reports can't see yet. */
export async function deliveredNotInvoiced() {
  await requireAdmin();
  const rows = await prisma.order.findMany({
    where: {
      status: "DELIVERED",
      invoices: { none: live },
      NOT: { quotation: { invoices: { some: live } } },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, number: true, total: true },
  });
  return { rows, total: rows.reduce((n, r) => n + r.total, 0) };
}

/* ------------------------------------------------------ who owes whom, now */

export const receivables = cache(async () => {
  await requireAdmin();
  const today = dhakaToday();
  const [open, received, applied, refunded] = await Promise.all([
    prisma.invoice.findMany({
      where: { status: { in: ["SENT", "PARTIALLY_PAID"] } },
      orderBy: [{ dueDate: "asc" }, { number: "asc" }],
      select: {
        id: true,
        number: true,
        invoiceDate: true,
        dueDate: true,
        total: true,
        credited: true,
        amountPaid: true,
        phone: true,
        customer: { select: { id: true, name: true, company: true } },
      },
    }),
    prisma.paymentReceived.groupBy({
      by: ["customerId"],
      _sum: { amount: true },
    }),
    // Added up in the database: there's one for every payment ever made
    prisma.$queryRaw<{ customerId: string; amount: number }[]>`
      select p."customerId", sum(a.amount)::float8 as amount
      from payment_allocations a join payments_received p on p.id = a."paymentId"
      group by p."customerId"`,
    prisma.refund.groupBy({
      by: ["customerId"],
      where: { kind: "CUSTOMER" },
      _sum: { amountTaka: true },
    }),
  ]);
  const unused = new Map(
    received.map((r) => [r.customerId, r._sum.amount ?? 0]),
  );
  const take = (id: string, amount: number) =>
    unused.set(id, (unused.get(id) ?? 0) - amount);
  for (const a of applied) take(a.customerId, a.amount);
  for (const r of refunded)
    if (r.customerId) take(r.customerId, r._sum.amountTaka ?? 0);
  const holding = [...unused].filter(([, n]) => n > 0);
  const customers = holding.length
    ? await prisma.customer.findMany({
        where: { id: { in: holding.map(([id]) => id) } },
        select: { id: true, name: true, company: true },
      })
    : [];
  const items = open
    .map((i) => ({
      id: i.id,
      number: i.number,
      partyId: i.customer.id,
      party: nameOf(i.customer),
      day: dayOf(i.invoiceDate),
      due: dayOf(i.dueDate) as string | null,
      balance: i.total - i.credited - i.amountPaid,
      phone: formatPhone(i.phone),
    }))
    .filter((i) => i.balance > 0);
  return {
    today,
    items,
    ...ageing(
      items,
      customers.map((c) => ({
        partyId: c.id,
        party: nameOf(c),
        amount: unused.get(c.id) ?? 0,
      })),
      today,
    ),
  };
});

export const payables = cache(async () => {
  await requireAdmin();
  const today = dhakaToday();
  const [purchases, payments] = await Promise.all([
    prisma.purchase.findMany({
      where: {
        status: { in: ["ORDERED", "RECEIVED"] },
        OR: [
          {
            amountPaid: { lt: prisma.purchase.fields.total },
            creditClosed: false,
          },
          // Paid in full before the goods came: still an advance
          { status: "ORDERED", billNumber: null, paidTaka: { gt: 0 } },
        ],
      },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { number: "asc" }],
      select: {
        id: true,
        number: true,
        status: true,
        orderDate: true,
        billNumber: true,
        billDate: true,
        dueDate: true,
        currency: true,
        exchangeRate: true,
        total: true,
        credited: true,
        amountPaid: true,
        paidTaka: true,
        supplier: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            contacts: true,
          },
        },
      },
    }),
    prisma.supplierPayment.findMany({
      select: {
        amountTaka: true,
        supplier: { select: { id: true, name: true } },
        allocations: { select: { amountTaka: true } },
        refunds: { select: { amountTaka: true } },
      },
    }),
  ]);
  const items = purchases
    .filter((p) => purchaseIsPayable(p))
    .map((p) => {
      const foreign = purchaseDue(p);
      const [main] = supplierPeople(p.supplier.contacts);
      return {
        id: p.id,
        number: p.number,
        partyId: p.supplier.id,
        party: p.supplier.name,
        day: dayOf(p.billDate ?? p.orderDate),
        due: p.dueDate ? dayOf(p.dueDate) : null,
        balance: Math.round(foreign * Number(p.exchangeRate)),
        bill: p.billNumber,
        currency: p.currency,
        /** In the bill's own currency. */
        foreign,
        person: main?.name ?? null,
        phone: main?.phone || p.supplier.phone,
        email: main?.email || p.supplier.email,
      } satisfies OpenItem & Record<string, unknown>;
    })
    .filter((p) => p.foreign > 0);
  // Paid but nothing owed for it yet: not applied, or applied to goods still to come
  const advances = [
    ...payments.map((p) => ({
      partyId: p.supplier.id,
      party: p.supplier.name,
      amount:
        p.amountTaka -
        [...p.allocations, ...p.refunds].reduce((n, a) => n + a.amountTaka, 0),
    })),
    ...purchases
      .filter((p) => !purchaseIsPayable(p))
      .map((p) => ({
        partyId: p.supplier.id,
        party: p.supplier.name,
        amount: p.paidTaka,
      })),
  ];
  return { today, items, ...ageing(items, advances, today) };
});

/** What the goods on the shelf cost. */
export async function stockValue() {
  await requireAdmin();
  return (await listStock({})).value ?? { taka: 0, uncosted: 0 };
}

// src/lib/admin/purchases/purchase-costs.ts
// Keeps purchases in step with the payments applied to them and the supplier's credit notes,
// and works out what things really cost. Not a "use server" file: callers check the session.
import "server-only";
import type { CreditGoods } from "@db/enums";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { shownItem, shownItemSelect } from "@/lib/catalog/naming";
import { formatDay } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import {
  dealLineCost,
  formatMoney,
  goodsCost,
  landedCosts,
  round2,
} from "@/lib/purchases/money";

/** Recounts what's paid and what the supplier credited. */
export async function syncPurchases(ids: string[], db: Db = prisma) {
  for (const id of new Set(ids)) {
    const [p, sum, notes] = await Promise.all([
      db.purchase.findUnique({ where: { id }, select: { total: true } }),
      db.supplierPaymentAllocation.aggregate({
        where: { purchaseId: id },
        _sum: { amount: true, amountTaka: true },
      }),
      db.creditNote.aggregate({
        where: { purchaseId: id },
        _sum: { total: true },
      }),
    ]);
    if (!p) continue;
    const paid = Number(sum._sum.amount ?? 0);
    const credited = Number(notes._sum.total ?? 0);
    await db.purchase.update({
      where: { id },
      data: {
        amountPaid: paid,
        paidTaka: sum._sum.amountTaka ?? 0,
        credited,
        creditClosed:
          credited > 0 && round2(Number(p.total) - credited - paid) <= 0,
      },
    });
  }
}

/** Prisma select for landedLines(). */
export const costSelect = {
  total: true,
  credited: true,
  amountPaid: true,
  paidTaka: true,
  exchangeRate: true,
  costs: { select: { amount: true } },
  items: {
    orderBy: { position: "asc" },
    select: {
      id: true,
      productId: true,
      orderItemId: true,
      quantity: true,
      lineTotal: true,
      creditItems: { select: { goods: true, quantity: true, amount: true } },
    },
  },
} as const;

type CostRow = {
  total: unknown;
  credited: unknown;
  amountPaid: unknown;
  paidTaka: number;
  exchangeRate: unknown;
  costs: { amount: number }[];
  items: {
    id: string;
    productId: string | null;
    orderItemId: string | null;
    quantity: number;
    lineTotal: unknown;
    creditItems: { goods: CreditGoods; quantity: number; amount: unknown }[];
  }[];
};

/** Units of a purchase line that stayed: bought less sent back. */
export const unitsKept = (i: {
  quantity: number;
  creditItems: { goods: CreditGoods; quantity: number }[];
}) =>
  i.quantity -
  i.creditItems.reduce((n, c) => n + (c.goods === "BACK" ? c.quantity : 0), 0);

/**
 * A purchase's cost in taka, and each line's share of it. Goods sent back count as never
 * bought, and a price credit lowers its line; import costs stay with the units that remain.
 */
export function landedLines(p: CostRow) {
  const goods = goodsCost({
    total: Number(p.total),
    credited: Number(p.credited),
    amountPaid: Number(p.amountPaid),
    paidTaka: p.paidTaka,
    exchangeRate: Number(p.exchangeRate),
  });
  const extra = p.costs.reduce((n, c) => n + c.amount, 0);
  const kept = p.items.map((i) => {
    const quantity = Math.max(0, unitsKept(i));
    const credited = i.creditItems.reduce((n, c) => n + Number(c.amount), 0);
    return {
      quantity,
      lineTotal: quantity ? Math.max(0, Number(i.lineTotal) - credited) : 0,
    };
  });
  const shares = landedCosts(kept, goods + extra);
  return {
    goods,
    extra,
    total: goods + extra,
    /** Everything went back: what it still cost us belongs to no units. */
    lost: kept.some((k) => k.quantity) ? 0 : goods + extra,
    lines: p.items.map((i, n) => ({
      id: i.id,
      productId: i.productId,
      orderItemId: i.orderItemId,
      quantity: kept[n].quantity,
      unit: shares[n].unit,
      total: shares[n].total,
    })),
  };
}

/**
 * Average landed cost per unit of products bought for stock and received, with opening stock
 * at the cost entered for it. `forDeals` also counts units bought for a sales order.
 */
export async function stockCosts(
  productIds: string[],
  forDeals = false,
  db: Db = prisma,
) {
  const ids = [...new Set(productIds)];
  if (!ids.length) return new Map<string, number>();
  const [rows, opening] = await Promise.all([
    db.purchase.findMany({
      where: {
        status: "RECEIVED",
        items: {
          some: {
            productId: { in: ids },
            ...(forDeals ? {} : { orderItemId: null }),
          },
        },
      },
      select: costSelect,
    }),
    db.stockAdjustment.findMany({
      where: {
        productId: { in: ids },
        quantity: { gt: 0 },
        unitCost: { gt: 0 },
      },
      select: { productId: true, quantity: true, unitCost: true },
    }),
  ]);
  const wanted = new Set(ids);
  const sums = new Map<string, { units: number; cost: number }>();
  const add = (id: string, units: number, cost: number) => {
    const s = sums.get(id) ?? { units: 0, cost: 0 };
    s.units += units;
    s.cost += cost;
    sums.set(id, s);
  };
  for (const p of rows)
    for (const l of landedLines(p).lines)
      if (
        l.productId &&
        wanted.has(l.productId) &&
        (forDeals || !l.orderItemId)
      )
        add(l.productId, l.quantity, l.total);
  for (const o of opening)
    add(o.productId, o.quantity, o.quantity * (o.unitCost ?? 0));
  return new Map(
    [...sums].flatMap(([id, s]) => (s.units ? [[id, s.cost / s.units]] : [])),
  );
}

export type LastPrice = {
  supplierId: string;
  currency: string;
  price: number;
  /** "Last bought: USD 120.00 from ABC, 3 Dec 2026" */
  text: string;
};

/** The latest price paid for each product. */
export async function lastPrices(productIds: string[]) {
  const ids = [...new Set(productIds)];
  const out = new Map<string, LastPrice>();
  if (!ids.length) return out;
  const rows = await prisma.purchaseItem.findMany({
    where: {
      productId: { in: ids },
      unitPrice: { gt: 0 },
      purchase: { status: { in: ["ORDERED", "RECEIVED"] } },
    },
    orderBy: { purchase: { orderDate: "desc" } },
    take: 400,
    select: {
      productId: true,
      unitPrice: true,
      purchase: {
        select: {
          orderDate: true,
          currency: true,
          supplier: { select: { id: true, name: true } },
        },
      },
    },
  });
  for (const r of rows) {
    if (!r.productId || out.has(r.productId)) continue;
    const price = Number(r.unitPrice);
    out.set(r.productId, {
      supplierId: r.purchase.supplier.id,
      currency: r.purchase.currency,
      price,
      text: `Last bought: ${formatMoney(price, r.purchase.currency)} from ${r.purchase.supplier.name}, ${formatDay(r.purchase.orderDate)}`,
    });
  }
  return out;
}

/** What each line of these sales orders cost us, by order. */
export const orderLineCosts = async (orderIds: string[], db: Db = prisma) =>
  (await orderAndStockCosts(orderIds, [], db)).orders;

/** The same, with the stock average of these products too: one read of the purchases. */
export async function orderAndStockCosts(
  orderIds: string[],
  productIds: string[],
  db: Db = prisma,
) {
  const ids = [...new Set(orderIds)];
  if (!ids.length)
    return {
      orders: new Map<string, OrderLineCost[]>(),
      stock: await stockCosts(productIds, false, db),
    };
  const items = await db.orderItem.findMany({
    where: { orderId: { in: ids } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      orderId: true,
      productId: true,
      productName: true,
      ...shownItemSelect,
      quantity: true,
      lineTotal: true,
    },
  });
  const [purchases, stock] = await Promise.all([
    db.purchase.findMany({
      where: {
        status: { in: ["ORDERED", "RECEIVED"] },
        items: { some: { orderItem: { orderId: { in: ids } } } },
      },
      select: costSelect,
    }),
    stockCosts(
      [...productIds, ...items.flatMap((i) => i.productId ?? [])],
      false,
      db,
    ),
  ]);
  const bought = new Map<string, { quantity: number; unitCost: number }[]>();
  for (const b of purchases.flatMap((p) => landedLines(p).lines))
    if (b.orderItemId) {
      const list = bought.get(b.orderItemId) ?? [];
      list.push({ quantity: b.quantity, unitCost: b.unit });
      bought.set(b.orderItemId, list);
    }
  const out = new Map<string, OrderLineCost[]>(ids.map((id) => [id, []]));
  for (const i of items)
    out.get(i.orderId)?.push({
      id: i.id,
      productId: i.productId,
      name: shownItem(i),
      quantity: i.quantity,
      sold: i.lineTotal,
      ...dealLineCost({
        name: shownItem(i),
        quantity: i.quantity,
        bought: bought.get(i.id) ?? [],
        stockCost: i.productId ? (stock.get(i.productId) ?? null) : null,
      }),
    });
  return { orders: out, stock };
}

type OrderLineCost = {
  id: string;
  productId: string | null;
  name: string;
  quantity: number;
  sold: number;
} & ReturnType<typeof dealLineCost>;

/**
 * What one sales order earns: the sale without VAT and AIT, less what its items cost us and
 * what was spent on the deal.
 */
export async function dealProfit(orderId: string) {
  const [order, costs, credits, invoices] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      select: {
        total: true,
        vatAmount: true,
        aitAmount: true,
        expenses: { select: { amount: true } },
      },
    }),
    orderLineCosts([orderId]),
    // Units taken off an invoice to be invoiced again don't change the deal
    prisma.creditNoteItem.findMany({
      where: {
        goods: { in: ["BACK", "NONE"] },
        creditNote: {
          invoice: {
            OR: [{ orderId }, { orderId: null, quotation: { orderId } }],
          },
        },
      },
      select: {
        goods: true,
        productId: true,
        name: true,
        quantity: true,
        amount: true,
      },
    }),
    prisma.invoice.findMany({
      where: {
        vatIncluded: { gt: 0 },
        OR: [{ orderId }, { orderId: null, quotation: { orderId } }],
      },
      select: {
        total: true,
        vatAmount: true,
        aitAmount: true,
        vatIncluded: true,
        creditNotes: { select: { net: true } },
      },
    }),
  ]);
  if (!order) return null;
  // VAT that was inside the prices isn't ours
  const inside = Math.round(
    invoices.reduce((n, i) => {
      const gross = i.total - i.vatAmount - i.aitAmount;
      const back = i.creditNotes.reduce((m, c) => m + Number(c.net), 0);
      return n + (gross > 0 ? (i.vatIncluded * (gross - back)) / gross : 0);
    }, 0),
  );
  const lines = costs.get(orderId) ?? [];
  const credited = credits.reduce((n, c) => n + Number(c.amount), 0);
  const returned = Math.round(
    credits.reduce((n, c) => {
      const l =
        c.goods === "BACK" &&
        lines.find((l) =>
          c.productId
            ? l.productId === c.productId
            : l.name.toLowerCase() === c.name.toLowerCase(),
        );
      return l && l.quantity > 0 ? n + (l.cost / l.quantity) * c.quantity : n;
    }, 0),
  );
  const revenue =
    order.total - order.vatAmount - order.aitAmount - credited - inside;
  const goods = lines.reduce((n, l) => n + l.cost, 0) - returned;
  const expenses = order.expenses.reduce((n, e) => n + e.amount, 0);
  const profit = revenue - goods - expenses;
  return {
    /** After credit notes. */
    revenue,
    credited,
    /** After taking back what returned goods cost. */
    goods,
    returned,
    expenses,
    profit,
    margin: revenue > 0 ? (profit / revenue) * 100 : null,
    /** Lines with units that have no known cost yet. */
    unknown: lines.filter((l) => l.unknown > 0).length,
    lines,
  };
}

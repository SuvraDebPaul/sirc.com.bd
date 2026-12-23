// src/lib/admin/purchase-costs.ts
// Keeps purchases in step with the payments applied to them, and works out what things
// really cost. Not a "use server" file: callers check the session.
import "server-only";
import { prisma } from "@/lib/prisma";
import {
  dealLineCost,
  formatMoney,
  goodsCost,
  landedCosts,
} from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";

/** Recounts what's been paid from the allocations. */
export async function syncPurchases(ids: string[]) {
  for (const id of new Set(ids)) {
    const sum = await prisma.supplierPaymentAllocation.aggregate({
      where: { purchaseId: id },
      _sum: { amount: true, amountTaka: true },
    });
    await prisma.purchase.update({
      where: { id },
      data: {
        amountPaid: sum._sum.amount ?? 0,
        paidTaka: sum._sum.amountTaka ?? 0,
      },
    });
  }
}

/** Prisma select for landedLines(). */
export const costSelect = {
  total: true,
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
    },
  },
} as const;

type CostRow = {
  total: unknown;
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
  }[];
};

/** A purchase's cost in taka, and each line's share of it. */
export function landedLines(p: CostRow) {
  const goods = goodsCost({
    total: Number(p.total),
    amountPaid: Number(p.amountPaid),
    paidTaka: p.paidTaka,
    exchangeRate: Number(p.exchangeRate),
  });
  const extra = p.costs.reduce((n, c) => n + c.amount, 0);
  const shares = landedCosts(
    p.items.map((i) => ({
      quantity: i.quantity,
      lineTotal: Number(i.lineTotal),
    })),
    goods + extra,
  );
  return {
    goods,
    extra,
    total: goods + extra,
    lines: p.items.map((i, n) => ({
      id: i.id,
      productId: i.productId,
      orderItemId: i.orderItemId,
      quantity: i.quantity,
      unit: shares[n].unit,
      total: shares[n].total,
    })),
  };
}

/** Average landed cost per unit of products bought for stock and received. */
export async function stockCosts(productIds: string[]) {
  const ids = [...new Set(productIds)];
  if (!ids.length) return new Map<string, number>();
  const rows = await prisma.purchase.findMany({
    where: {
      status: "RECEIVED",
      items: { some: { productId: { in: ids }, orderItemId: null } },
    },
    select: costSelect,
  });
  const sums = new Map<string, { units: number; cost: number }>();
  for (const p of rows)
    for (const l of landedLines(p).lines) {
      if (!l.productId || l.orderItemId || !ids.includes(l.productId)) continue;
      const s = sums.get(l.productId) ?? { units: 0, cost: 0 };
      s.units += l.quantity;
      s.cost += l.total;
      sums.set(l.productId, s);
    }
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

/**
 * What one sales order earns: the sale without VAT and AIT, less what its items cost us and
 * what was spent on the deal.
 */
export async function dealProfit(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      total: true,
      vatAmount: true,
      aitAmount: true,
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          productId: true,
          productName: true,
          quantity: true,
          lineTotal: true,
        },
      },
      expenses: { select: { amount: true } },
    },
  });
  if (!order) return null;
  const itemIds = order.items.map((i) => i.id);
  const [purchases, stock] = await Promise.all([
    prisma.purchase.findMany({
      where: {
        status: { in: ["ORDERED", "RECEIVED"] },
        items: { some: { orderItemId: { in: itemIds } } },
      },
      select: costSelect,
    }),
    stockCosts(order.items.flatMap((i) => (i.productId ? [i.productId] : []))),
  ]);
  const bought = purchases.flatMap((p) => landedLines(p).lines);
  const lines = order.items.map((i) => ({
    id: i.id,
    name: i.productName,
    quantity: i.quantity,
    sold: i.lineTotal,
    ...dealLineCost({
      name: i.productName,
      quantity: i.quantity,
      bought: bought
        .filter((b) => b.orderItemId === i.id)
        .map((b) => ({ quantity: b.quantity, unitCost: b.unit })),
      stockCost: i.productId ? (stock.get(i.productId) ?? null) : null,
    }),
  }));
  const revenue = order.total - order.vatAmount - order.aitAmount;
  const goods = lines.reduce((n, l) => n + l.cost, 0);
  const expenses = order.expenses.reduce((n, e) => n + e.amount, 0);
  const profit = revenue - goods - expenses;
  return {
    revenue,
    goods,
    expenses,
    profit,
    margin: revenue > 0 ? (profit / revenue) * 100 : null,
    /** Lines with units that have no known cost yet. */
    unknown: lines.filter((l) => l.unknown > 0).length,
    lines,
  };
}

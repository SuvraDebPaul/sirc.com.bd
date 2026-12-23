// src/lib/admin/purchases.ts
// Reads for the Purchases pages. Every function checks the session itself.
import "server-only";
import { randomUUID } from "node:crypto";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import type {
  PurchaseFormValues,
  PurchaseLineInput,
} from "@/lib/purchases/form";
import { purchaseDue } from "@/lib/purchases/money";
import { dayOf, dhakaToday, formatDay } from "@/lib/quotations/dates";
import type { Prisma } from "../../../generated/prisma/client";
import { orderLines } from "./fulfilment";
import { purchaseIsPayable, purchaseStatuses } from "./labels";
import { landedLines, lastPrices, unitsKept } from "./purchase-costs";
import { PAGE_SIZE } from "./queries";
import { supplierHitSelect, toSupplierHit } from "./suppliers";

const UUID = /^[0-9a-f-]{36}$/i;

/** Status tabs plus "To pay": goods or bill here, not fully paid. */
export const purchaseViews = [...purchaseStatuses, "UNPAID"] as const;

const unpaidWhere = (): Prisma.PurchaseWhereInput => ({
  amountPaid: { lt: prisma.purchase.fields.total },
  creditClosed: false,
  OR: [
    { status: "RECEIVED" },
    { status: "ORDERED", billNumber: { not: null } },
  ],
});

export async function listPurchases(params: {
  q?: string;
  page?: string;
  status?: string;
}) {
  await requireStaff();
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const view = purchaseViews.find((v) => v === params.status);
  const term = params.q?.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  const where: Prisma.PurchaseWhereInput = {
    AND: [
      view === "UNPAID" ? unpaidWhere() : view ? { status: view } : {},
      term
        ? {
            OR: [
              { number: like },
              { reference: like },
              { billNumber: like },
              { supplier: { name: like } },
              { items: { some: { OR: [{ name: like }, { model: like }] } } },
              { items: { some: { orderItem: { order: { number: like } } } } },
            ],
          }
        : {},
    ],
  };
  const [rows, total, counts, unpaid, onOrder] = await Promise.all([
    prisma.purchase.findMany({
      where,
      orderBy: [{ orderDate: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        status: true,
        orderDate: true,
        expectedDate: true,
        billNumber: true,
        dueDate: true,
        currency: true,
        total: true,
        credited: true,
        amountPaid: true,
        supplier: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.purchase.count({ where }),
    prisma.purchase.groupBy({ by: ["status"], _count: true }),
    prisma.purchase.findMany({
      where: unpaidWhere(),
      select: {
        dueDate: true,
        total: true,
        credited: true,
        amountPaid: true,
        exchangeRate: true,
      },
    }),
    prisma.purchase.findMany({
      where: { status: "ORDERED" },
      select: { total: true, exchangeRate: true },
    }),
  ]);
  const taka = (n: unknown, rate: unknown) => Number(n) * Number(rate);
  const today = dhakaToday();
  const owed = (list: typeof unpaid) =>
    Math.round(
      list.reduce((n, p) => n + taka(purchaseDue(p), p.exchangeRate), 0),
    );
  const overdue = unpaid.filter((p) => p.dueDate && dayOf(p.dueDate) < today);
  return {
    rows: rows.map((r) => ({
      ...r,
      total: Number(r.total),
      balance: purchaseDue(r),
      payable: purchaseIsPayable(r),
      overdue: Boolean(
        purchaseIsPayable(r) &&
          r.dueDate &&
          dayOf(r.dueDate) < today &&
          purchaseDue(r) > 0,
      ),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    view,
    all: counts.reduce((n, c) => n + c._count, 0),
    counts: {
      ...Object.fromEntries(counts.map((c) => [c.status, c._count])),
      UNPAID: unpaid.length,
    } as Partial<Record<(typeof purchaseViews)[number], number>>,
    summary: {
      /** In taka, foreign bills at their purchase's rate. */
      owed: owed(unpaid),
      overdue: owed(overdue),
      overdueCount: overdue.length,
      onOrder: Math.round(
        onOrder.reduce((n, p) => n + taka(p.total, p.exchangeRate), 0),
      ),
      onOrderCount: onOrder.length,
    },
  };
}

export async function getPurchase(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const p = await prisma.purchase.findUnique({
    where: { id },
    include: {
      supplier: {
        select: { id: true, name: true, country: true, paymentTermDays: true },
      },
      items: {
        orderBy: { position: "asc" },
        include: {
          product: { select: { id: true, slug: true } },
          orderItem: {
            select: {
              order: {
                select: { id: true, number: true, name: true, company: true },
              },
            },
          },
          creditItems: {
            select: { goods: true, quantity: true, amount: true },
          },
        },
      },
      creditNotes: {
        orderBy: [{ date: "asc" }, { number: "asc" }],
        select: {
          id: true,
          number: true,
          date: true,
          reason: true,
          total: true,
        },
      },
      costs: {
        orderBy: [{ date: "asc" }, { number: "asc" }],
        select: {
          id: true,
          number: true,
          date: true,
          category: true,
          payee: true,
          amount: true,
        },
      },
      allocations: {
        orderBy: { payment: { date: "asc" } },
        select: {
          amount: true,
          amountTaka: true,
          payment: {
            select: { id: true, number: true, date: true, mode: true },
          },
        },
      },
      createdBy: { select: { name: true } },
    },
  });
  if (!p) return null;
  const landed = landedLines(p);
  const n = Number;
  return {
    ...p,
    exchangeRate: n(p.exchangeRate),
    subtotal: n(p.subtotal),
    discount: n(p.discount),
    freight: n(p.freight),
    vatAmount: n(p.vatAmount),
    adjustment: n(p.adjustment),
    total: n(p.total),
    amountPaid: n(p.amountPaid),
    credited: n(p.credited),
    balance: purchaseDue(p),
    creditNotes: p.creditNotes.map((c) => ({ ...c, total: n(c.total) })),
    payable: purchaseIsPayable(p),
    items: p.items.map((i, k) => ({
      ...i,
      unitPrice: n(i.unitPrice),
      lineTotal: n(i.lineTotal),
      unitCost: Math.round(landed.lines[k].unit),
      sentBack: i.quantity - unitsKept(i),
      order: i.orderItem?.order ?? null,
    })),
    allocations: p.allocations.map((a) => ({ ...a, amount: n(a.amount) })),
    landed: { goods: landed.goods, extra: landed.extra, total: landed.total },
  };
}

/** Purchases with lines for this sales order, for the order's page. */
export async function purchasesForOrder(orderId: string) {
  await requireStaff();
  const [rows, left] = await Promise.all([
    prisma.purchase.findMany({
      where: { items: { some: { orderItem: { orderId } } } },
      orderBy: [{ orderDate: "asc" }, { number: "asc" }],
      select: {
        id: true,
        number: true,
        status: true,
        expectedDate: true,
        supplier: { select: { name: true } },
        items: {
          where: { orderItem: { orderId } },
          select: { quantity: true },
        },
      },
    }),
    linesToBuy(orderId),
  ]);
  return {
    purchases: rows.map(({ items, ...r }) => ({
      ...r,
      units: items.reduce((n, i) => n + i.quantity, 0),
    })),
    /** Units not on a purchase yet (they may simply come from stock). */
    left: left.reduce((n, l) => n + l.quantity, 0),
  };
}

export const orderLabel = (o: {
  number: string;
  name: string;
  company: string | null;
}) => `${o.number} · ${o.company || o.name}`;

/** An order's lines, less what's already on a purchase, as purchase lines without prices. */
export async function linesToBuy(
  orderId: string,
): Promise<PurchaseLineInput[]> {
  await requireStaff();
  if (!UUID.test(orderId)) return [];
  const [order, lines, bought] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      select: { number: true, name: true, company: true },
    }),
    orderLines(orderId),
    prisma.purchaseItem.findMany({
      where: {
        orderItem: { orderId },
        purchase: { status: { not: "CANCELLED" } },
      },
      select: {
        orderItemId: true,
        quantity: true,
        creditItems: { select: { goods: true, quantity: true } },
      },
    }),
  ]);
  if (!order) return [];
  // Units sent back to the supplier have to be bought again
  const had = new Map<string | null, number>();
  for (const b of bought)
    had.set(b.orderItemId, (had.get(b.orderItemId) ?? 0) + unitsKept(b));
  const open = lines
    .map((l) => ({ ...l, left: l.ordered - (had.get(l.orderItemId) ?? 0) }))
    .filter((l) => l.left > 0);
  const last = await lastPrices(
    open.flatMap((l) => (l.productId ? [l.productId] : [])),
  );
  return open.map((l) => ({
    key: randomUUID(),
    productId: l.productId,
    orderItemId: l.orderItemId,
    forDeal: orderLabel(order),
    name: l.name,
    model: l.model,
    brand: l.brand,
    details: "",
    unit: l.unit,
    quantity: l.left,
    unitPrice: 0,
    lastBought: (l.productId && last.get(l.productId)?.text) || null,
  }));
}

const blankLine = (): PurchaseLineInput => ({
  key: randomUUID(),
  productId: null,
  orderItemId: null,
  forDeal: null,
  name: "",
  model: "",
  brand: "",
  details: "",
  unit: "pcs",
  quantity: 1,
  unitPrice: 0,
  lastBought: null,
});

/** A new purchase: blank, from a supplier, or with what a sales order still needs. */
export async function newPurchaseValues(from: {
  supplier?: string;
  order?: string;
}): Promise<PurchaseFormValues> {
  const staff = await requireStaff();
  const [supplier, lines] = await Promise.all([
    from.supplier && UUID.test(from.supplier)
      ? prisma.supplier.findUnique({
          where: { id: from.supplier },
          select: supplierHitSelect,
        })
      : null,
    from.order ? linesToBuy(from.order) : [],
  ]);
  const hit = supplier ? toSupplierHit(supplier) : null;
  return {
    id: null,
    number: null,
    supplier: hit,
    attention: hit?.people[0] ?? "",
    reference: "",
    orderDate: dhakaToday(),
    expectedDate: "",
    currency: hit?.currency ?? "BDT",
    exchangeRate: hit ? await lastRate(hit.currency) : 1,
    lines: lines.length ? lines : [blankLine()],
    discount: 0,
    freight: 0,
    vatPercent: 0,
    adjustment: 0,
    shipping: "",
    paymentTerms: "",
    deliverTo: "",
    notes: "",
    signedById: staff.id,
    amountPaid: 0,
  };
}

/** The rate on the latest purchase in this currency, as a starting point; 0 when none. */
export async function lastRate(currency: string) {
  if (currency === "BDT") return 1;
  const p = await prisma.purchase.findFirst({
    where: { currency },
    orderBy: [{ orderDate: "desc" }, { createdAt: "desc" }],
    select: { exchangeRate: true },
  });
  return p ? Number(p.exchangeRate) : 0;
}

export async function purchaseValues(
  id: string,
): Promise<PurchaseFormValues | null> {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const p = await prisma.purchase.findUnique({
    where: { id },
    include: {
      supplier: { select: supplierHitSelect },
      items: {
        orderBy: { position: "asc" },
        include: {
          orderItem: {
            select: {
              order: { select: { number: true, name: true, company: true } },
            },
          },
        },
      },
    },
  });
  if (!p || p.status === "CANCELLED") return null;
  return {
    id: p.id,
    number: p.number,
    supplier: toSupplierHit(p.supplier),
    attention: p.attention ?? "",
    reference: p.reference ?? "",
    orderDate: dayOf(p.orderDate),
    expectedDate: p.expectedDate ? dayOf(p.expectedDate) : "",
    currency: p.currency,
    exchangeRate: Number(p.exchangeRate),
    lines: p.items.map((i) => ({
      key: i.id,
      productId: i.productId,
      orderItemId: i.orderItemId,
      forDeal: i.orderItem ? orderLabel(i.orderItem.order) : null,
      name: i.name,
      model: i.model ?? "",
      brand: i.brand ?? "",
      details: i.details ?? "",
      unit: i.unit ?? "",
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      lastBought: null,
    })),
    discount: Number(p.discount),
    freight: Number(p.freight),
    vatPercent: p.vatPercent,
    adjustment: Number(p.adjustment),
    shipping: p.shipping ?? "",
    paymentTerms: p.paymentTerms ?? "",
    deliverTo: p.deliverTo ?? "",
    notes: p.notes ?? "",
    signedById: p.signedById,
    amountPaid: Number(p.amountPaid),
  };
}

/** "PO-0000001 · ABC Ltd, 3 Dec 2026", for expense links. */
export const purchaseLabel = (p: {
  number: string;
  orderDate: Date;
  supplier: { name: string };
}) => `${p.number} · ${p.supplier.name}, ${formatDay(p.orderDate)}`;

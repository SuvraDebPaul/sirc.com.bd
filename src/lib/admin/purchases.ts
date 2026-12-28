// src/lib/admin/purchases.ts
// Reads for the Purchases pages. Every function checks the session itself.
import "server-only";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { shownName, shownProduct } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import type {
  PurchaseFormValues,
  PurchaseLineInput,
} from "@/lib/purchases/form";
import { purchaseDue } from "@/lib/purchases/money";
import { dayOf, dhakaToday, formatDay } from "@/lib/quotations/dates";
import type { Prisma } from "../../../generated/prisma/client";
import { orderLines } from "./fulfilment";
import { purchaseIsPayable } from "./labels";
import { landedLines, lastPrices, unitsKept } from "./purchase-costs";
import { PAGE_SIZE } from "./queries";
import { supplierHitSelect, supplierPeople, toSupplierHit } from "./suppliers";

const UUID = /^[0-9a-f-]{36}$/i;

/** Status tabs plus "To pay" (goods or bill here, not fully paid) and the late ones of those. */
export const purchaseViews = [
  "DRAFT",
  "ORDERED",
  "RECEIVED",
  "UNPAID",
  "OVERDUE",
  "CANCELLED",
] as const;

const unpaidWhere = (): Prisma.PurchaseWhereInput => ({
  amountPaid: { lt: prisma.purchase.fields.total },
  creditClosed: false,
  OR: [
    { status: "RECEIVED" },
    { status: "ORDERED", billNumber: { not: null } },
  ],
});

const overdueWhere = (): Prisma.PurchaseWhereInput => ({
  ...unpaidWhere(),
  dueDate: { lt: new Date(`${dhakaToday()}T00:00:00Z`) },
});

/** The figures above the purchases list, in taka. Amounts are for admins only. */
export async function getPurchaseFigures() {
  const staff = await requireStaff();
  await io();
  const today = dhakaToday();
  const select = {
    status: true,
    expectedDate: true,
    dueDate: true,
    exchangeRate: true,
    total: true,
    credited: true,
    amountPaid: true,
  } as const;
  const [open, unpaid] = await Promise.all([
    prisma.purchase.findMany({
      where: { status: { in: ["DRAFT", "ORDERED"] } },
      select,
    }),
    prisma.purchase.findMany({
      where: unpaidWhere(),
      orderBy: { dueDate: "asc" },
      select,
    }),
  ]);
  const figure = (
    list: typeof open,
    amount: (p: (typeof open)[number]) => number,
  ) => ({
    count: list.length,
    /** Foreign ones at their purchase's rate; null for staff. */
    taka:
      staff.role === "ADMIN"
        ? Math.round(
            list.reduce((n, p) => n + amount(p) * Number(p.exchangeRate), 0),
          )
        : null,
  });
  const total = (p: (typeof open)[number]) => Number(p.total);
  const ordered = open.filter((p) => p.status === "ORDERED");
  const dated = ordered.filter((p) => p.expectedDate);
  const delayed = dated.filter(
    (p) => p.expectedDate && dayOf(p.expectedDate) < today,
  );
  const overdue = unpaid.filter((p) => p.dueDate && dayOf(p.dueDate) < today);
  return {
    staff,
    onOrder: figure(ordered, total),
    delayed: delayed.length,
    coming: dated.length - delayed.length,
    undated: ordered.length - dated.length,
    owed: figure(unpaid, purchaseDue),
    overdue: figure(overdue, purchaseDue),
    /** The pay-by date of the longest overdue bill. */
    oldest: overdue[0]?.dueDate ? dayOf(overdue[0].dueDate) : null,
    draft: figure(
      open.filter((p) => p.status === "DRAFT"),
      total,
    ),
  };
}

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
      view === "UNPAID"
        ? unpaidWhere()
        : view === "OVERDUE"
          ? overdueWhere()
          : view
            ? { status: view }
            : {},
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
  const [rows, total, counts, unpaid, overdue] = await Promise.all([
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
        receivedDate: true,
        attention: true,
        billNumber: true,
        dueDate: true,
        currency: true,
        total: true,
        credited: true,
        amountPaid: true,
        supplier: {
          select: { name: true, phone: true, email: true, contacts: true },
        },
        items: {
          orderBy: { position: "asc" },
          take: 2,
          select: {
            name: true,
            brand: true,
            model: true,
            quantity: true,
            orderItem: { select: { order: { select: { number: true } } } },
          },
        },
        _count: { select: { items: true } },
      },
    }),
    prisma.purchase.count({ where }),
    prisma.purchase.groupBy({ by: ["status"], _count: true }),
    prisma.purchase.count({ where: unpaidWhere() }),
    prisma.purchase.count({ where: overdueWhere() }),
  ]);
  const saved = await prisma.reminder.findMany({
    where: { kind: "BILL", subjectId: { in: rows.map((r) => r.id) } },
    select: { subjectId: true, remindAt: true, note: true },
  });
  const reminders = new Map(saved.map((r) => [r.subjectId, r]));
  return {
    rows: rows.map(({ supplier, items, ...r }) => {
      const main = supplierPeople(supplier.contacts)[0];
      return {
        ...r,
        total: Number(r.total),
        credited: Number(r.credited),
        amountPaid: Number(r.amountPaid),
        balance: purchaseDue(r),
        payable: purchaseIsPayable(r),
        items: items.map((i) => ({
          name: shownName(i.name, i.brand, i.model),
          quantity: i.quantity,
        })),
        /** The sales order the first items are for. */
        forOrder:
          items.find((i) => i.orderItem)?.orderItem?.order.number ?? null,
        supplier: {
          name: supplier.name,
          person: r.attention || main?.name || null,
          phone: main?.phone || supplier.phone,
          email: main?.email || supplier.email,
        },
        reminder: reminders.get(r.id) ?? null,
      };
    }),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    view,
    all: counts.reduce((n, c) => n + c._count, 0),
    counts: {
      ...Object.fromEntries(counts.map((c) => [c.status, c._count])),
      UNPAID: unpaid,
      OVERDUE: overdue,
    } as Partial<Record<(typeof purchaseViews)[number], number>>,
  };
}

export async function getPurchase(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const p = await prisma.purchase.findUnique({
    where: { id },
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          country: true,
          paymentTermDays: true,
          phone: true,
          email: true,
          contacts: true,
        },
      },
      items: {
        orderBy: { position: "asc" },
        include: {
          product: {
            select: {
              id: true,
              slug: true,
              images: {
                orderBy: { sortOrder: "asc" },
                take: 1,
                select: { url: true },
              },
            },
          },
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

/** One product to buy again for stock, and who it was last bought from. */
async function productToBuy(id: string) {
  const [product, bought, last] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      select: { name: true, model: true, brand: { select: { name: true } } },
    }),
    prisma.purchaseItem.findFirst({
      where: {
        productId: id,
        purchase: {
          status: { not: "CANCELLED" },
          supplier: { isActive: true },
        },
      },
      orderBy: { purchase: { orderDate: "desc" } },
      select: { unit: true, purchase: { select: { supplierId: true } } },
    }),
    lastPrices([id]),
  ]);
  if (!product) return null;
  return {
    supplierId: bought?.purchase.supplierId,
    line: {
      ...blankLine(),
      productId: id,
      name: shownProduct(product),
      model: product.model ?? "",
      brand: product.brand?.name ?? "",
      unit: bought?.unit || "pcs",
      lastBought: last.get(id)?.text ?? null,
    },
  };
}

/**
 * A new purchase: blank, from a supplier, with what a sales order still needs, or with one
 * product that's running low.
 */
export async function newPurchaseValues(from: {
  supplier?: string;
  order?: string;
  product?: string;
}): Promise<PurchaseFormValues> {
  const staff = await requireStaff();
  const again =
    from.product && UUID.test(from.product)
      ? await productToBuy(from.product)
      : null;
  const supplierId = from.supplier ?? again?.supplierId;
  const [supplier, lines] = await Promise.all([
    supplierId && UUID.test(supplierId)
      ? prisma.supplier.findUnique({
          where: { id: supplierId },
          select: supplierHitSelect,
        })
      : null,
    from.order ? linesToBuy(from.order) : again ? [again.line] : [],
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
      name: shownName(i.name, i.brand, i.model),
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

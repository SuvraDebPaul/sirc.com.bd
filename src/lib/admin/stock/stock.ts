// src/lib/admin/stock/stock.ts
// Reads for the Stock pages, and the stock shown on purchases and challans. Every function
// checks the session itself.
import { PAGE_SIZE } from "@/lib/admin/shared/list-params";
import { pageNumber } from "@/lib/admin/shared/list-query";
import "server-only";
import type { Prisma } from "@db/client";
import { productTextWhere } from "@/lib/admin/catalogue/product-search";
import { stockCosts } from "@/lib/admin/purchases/purchase-costs";
import { requireStaff } from "@/lib/auth/session";
import {
  caps,
  shownName,
  shownProduct,
  shownSelect,
} from "@/lib/catalog/naming";
import { serialList } from "@/lib/deliveries/form";
import { prisma } from "@/lib/prisma";
import {
  available,
  isLow,
  type LineStock,
  type StockLevel,
  serialKey,
  serialKeys,
  stockReasonName,
} from "@/lib/stock/stock";
import { inHouse, levelOf, onShelf, stockLevels } from "./stock-levels";

const UUID = /^[0-9a-f-]{36}$/i;

export const stockViews = ["IN", "WAY", "LOW", "FIX"] as const;
export type StockView = (typeof stockViews)[number];
export const stockViewName: Record<StockView, string> = {
  IN: "In stock",
  WAY: "On the way",
  LOW: "Running low",
  FIX: "Needs fixing",
};

const productSelect = {
  id: true,
  name: true,
  model: true,
  sku: true,
  serialsSince: true,
  reorderLevel: true,
  brand: { select: { name: true } },
  images: {
    orderBy: { sortOrder: "asc" },
    take: 1,
    select: { url: true },
  },
} as const satisfies Prisma.ProductSelect;

/** Challan lines that left with fewer serial numbers than units, per product. */
async function linesMissingSerials(productIds?: string[]) {
  const followed = await prisma.product.findMany({
    where: {
      serialsSince: { not: null },
      ...(productIds ? { id: { in: productIds } } : {}),
    },
    select: { id: true, serialsSince: true },
  });
  if (!followed.length) return [];
  const since = new Map(followed.map((p) => [p.id, p.serialsSince as Date]));
  const lines = await prisma.deliveryItem.findMany({
    where: {
      productId: { in: followed.map((p) => p.id) },
      delivery: { status: { in: ["DISPATCHED", "DELIVERED"] } },
    },
    select: {
      productId: true,
      quantity: true,
      serials: true,
      delivery: { select: { id: true, number: true, createdAt: true } },
    },
  });
  return lines.flatMap((l) => {
    const from = l.productId ? since.get(l.productId) : undefined;
    const missing = l.quantity - serialList(l.serials ?? "").length;
    // Challans from before the product was followed aren't expected to have them
    return l.productId && from && l.delivery.createdAt >= from && missing > 0
      ? [{ productId: l.productId, missing, delivery: l.delivery }]
      : [];
  });
}

/** What's wrong with a product's stock records, in words; empty when nothing is. */
function stockProblems(
  level: StockLevel,
  p: { serialsSince: Date | null },
  known: number,
  challansMissing: number,
) {
  const out: string[] = [];
  if (level.counted && level.onHand < 0)
    out.push(
      `${-level.onHand} more sent out than came in: mark the purchase received, or count the stock.`,
    );
  if (p.serialsSince) {
    const gap = Math.max(0, level.onHand) - known;
    if (gap > 0)
      out.push(
        `${gap} unit${gap === 1 ? "" : "s"} in stock without a serial number.`,
      );
    if (gap < 0)
      out.push(
        `${known} serial numbers for ${Math.max(0, level.onHand)} in stock: count the stock.`,
      );
    if (challansMissing)
      out.push(
        `${challansMissing} delivered unit${challansMissing === 1 ? "" : "s"} without a serial number.`,
      );
  }
  return out;
}

const knownSerials = async (productIds?: string[]) =>
  new Map(
    (
      await prisma.stockSerial.groupBy({
        by: ["productId"],
        where: {
          ...inHouse,
          ...(productIds ? { productId: { in: productIds } } : {}),
        },
        _count: true,
      })
    ).map((r) => [r.productId, r._count]),
  );

/**
 * Products with any stock record; with a search, any product, so stock can be entered for one
 * that has none yet.
 */
export async function listStock(params: {
  q?: string;
  page?: string;
  status?: string;
}) {
  const staff = await requireStaff();
  const view = stockViews.find((v) => v === params.status);
  const term = params.q?.trim().slice(0, 100) || undefined;
  const [levels, known, missing] = await Promise.all([
    stockLevels(),
    knownSerials(),
    linesMissingSerials(),
  ]);
  const short = new Map<string, number>();
  for (const m of missing)
    short.set(m.productId, (short.get(m.productId) ?? 0) + m.missing);

  const active = await prisma.product.findMany({
    where: { id: { in: [...levels.keys()] } },
    orderBy: { name: "asc" },
    select: productSelect,
  });
  const withStock = (p: (typeof active)[number]) => {
    const level = levelOf(levels, p.id);
    return {
      id: p.id,
      name: shownProduct(p),
      detail: [
        p.brand && caps(p.brand.name),
        p.model && `Model ${caps(p.model)}`,
      ]
        .filter(Boolean)
        .join(" · "),
      image: p.images[0]?.url ?? null,
      serials: Boolean(p.serialsSince),
      reorderLevel: p.reorderLevel,
      level,
      low: isLow(level, p.reorderLevel),
      problems: stockProblems(
        level,
        p,
        known.get(p.id) ?? 0,
        short.get(p.id) ?? 0,
      ),
    };
  };
  const all = active.map(withStock);
  const inView = (r: (typeof all)[number], v: StockView) =>
    v === "IN"
      ? r.level.counted && r.level.onHand > 0
      : v === "WAY"
        ? r.level.incoming > 0
        : v === "LOW"
          ? r.low
          : r.problems.length > 0;

  let rows = all;
  if (term) {
    const found = await prisma.product.findMany({
      where: productTextWhere(term),
      orderBy: { name: "asc" },
      take: 200,
      select: productSelect,
    });
    // Products already in the stock records first
    rows = found
      .map(withStock)
      .sort((a, b) => Number(levels.has(b.id)) - Number(levels.has(a.id)));
  }
  if (view) rows = rows.filter((r) => inView(r, view));
  const page = pageNumber(params.page);

  const stocked = all.filter((r) => r.level.counted && r.level.onHand > 0);
  // Cost figures are for admins only: not even worked out for anyone else
  let value: { taka: number; uncosted: number } | null = null;
  if (staff.role === "ADMIN") {
    const costs = await stockCosts(
      stocked.map((r) => r.id),
      true,
    );
    value = {
      taka: Math.round(
        stocked.reduce(
          (n, r) => n + r.level.onHand * (costs.get(r.id) ?? 0),
          0,
        ),
      ),
      uncosted: stocked.filter((r) => !costs.get(r.id)).length,
    };
  }
  return {
    rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: rows.length,
    page,
    pages: Math.max(1, Math.ceil(rows.length / PAGE_SIZE)),
    view,
    all: all.length,
    counts: {
      IN: stocked.length,
      WAY: all.filter((r) => inView(r, "WAY")).length,
      LOW: all.filter((r) => r.low).length,
      FIX: all.filter((r) => r.problems.length).length,
    },
    units: stocked.reduce((n, r) => n + r.level.onHand, 0),
    /** Products in stock with every unit already promised to customers. */
    allPromised: stocked.filter((r) => available(r.level) <= 0).length,
    incoming: all.reduce((n, r) => n + r.level.incoming, 0),
    value,
    serials: term ? await findSerials(term) : [],
  };
}

/* ------------------------------------------------------ serial numbers */

const unitSelect = {
  id: true,
  serial: true,
  product: { select: { id: true, ...shownSelect, warrantyMonths: true } },
  purchase: {
    select: {
      id: true,
      number: true,
      status: true,
      receivedDate: true,
      supplier: { select: { name: true } },
    },
  },
  addedBy: { select: { reason: true, date: true } },
  removedBy: { select: { reason: true, date: true } },
  delivery: {
    select: {
      id: true,
      number: true,
      status: true,
      name: true,
      company: true,
      deliveredAt: true,
    },
  },
} as const satisfies Prisma.StockSerialSelect;

type UnitRow = Prisma.StockSerialGetPayload<{ select: typeof unitSelect }>;

export type UnitState = "SHELF" | "PICKED" | "OUT" | "REMOVED" | "EXPECTED";

const addMonths = (d: Date, months: number) => {
  const out = new Date(d);
  out.setUTCMonth(out.getUTCMonth() + months);
  return out;
};

type UnitCertificate = { id: string; number: string; endDate: Date };

function toUnit(u: UnitRow) {
  const state: UnitState = u.delivery
    ? u.delivery.status === "DRAFT"
      ? "PICKED"
      : "OUT"
    : u.removedBy
      ? "REMOVED"
      : u.purchase && u.purchase.status !== "RECEIVED"
        ? "EXPECTED"
        : "SHELF";
  return {
    id: u.id as string | null,
    serial: u.serial,
    product: {
      id: u.product.id as string | null,
      name: shownProduct(u.product),
    },
    state,
    purchase: u.purchase,
    added: u.addedBy
      ? { reason: stockReasonName[u.addedBy.reason], date: u.addedBy.date }
      : null,
    removed: u.removedBy
      ? { reason: stockReasonName[u.removedBy.reason], date: u.removedBy.date }
      : null,
    delivery: u.delivery,
    warrantyUntil:
      u.delivery?.deliveredAt && u.product.warrantyMonths
        ? addMonths(u.delivery.deliveredAt, u.product.warrantyMonths)
        : null,
    /** Set by findSerials. */
    certificate: null as UnitCertificate | null,
  };
}

export type StockUnit = ReturnType<typeof toUnit>;

/** Units whose serial number contains the text, including ones only written on a challan. */
async function findSerials(term: string): Promise<StockUnit[]> {
  const key = serialKey(term);
  if (key.length < 3) return [];
  const [units, lines] = await Promise.all([
    prisma.stockSerial.findMany({
      where: { serial: { contains: key } },
      orderBy: { serial: "asc" },
      take: 10,
      select: unitSelect,
    }),
    prisma.deliveryItem.findMany({
      where: {
        serials: { contains: term.trim(), mode: "insensitive" },
        delivery: { status: { not: "CANCELLED" } },
      },
      orderBy: { delivery: { date: "desc" } },
      take: 10,
      select: {
        name: true,
        serials: true,
        product: { select: { id: true, ...shownSelect, warrantyMonths: true } },
        delivery: { select: unitSelect.delivery.select },
      },
    }),
  ]);
  const out = units.map(toUnit);
  for (const l of lines)
    for (const serial of serialKeys(l.serials)) {
      if (!serial.includes(key)) continue;
      // Already listed as a followed unit (it may be back in stock since)
      if (
        out.some((u) => u.serial === serial && u.product.id === l.product?.id)
      )
        continue;
      out.push({
        id: null,
        serial,
        product: {
          id: l.product?.id ?? null,
          name: l.product ? shownProduct(l.product) : l.name,
        },
        state: l.delivery.status === "DRAFT" ? "PICKED" : "OUT",
        purchase: null,
        added: null,
        removed: null,
        delivery: l.delivery,
        warrantyUntil:
          l.delivery.deliveredAt && l.product?.warrantyMonths
            ? addMonths(l.delivery.deliveredAt, l.product.warrantyMonths)
            : null,
        certificate: null,
      });
    }
  return withCertificates(out.slice(0, 12), key);
}

/** The certificate that runs longest for each unit; a repair one too. */
async function withCertificates(units: StockUnit[], key: string) {
  if (!units.length) return units;
  const rows = await prisma.warrantyCertificate.findMany({
    where: {
      voidedAt: null,
      serials: { contains: key, mode: "insensitive" },
    },
    orderBy: { endDate: "desc" },
    take: 200,
    select: {
      id: true,
      number: true,
      endDate: true,
      kind: true,
      productId: true,
      serials: true,
    },
  });
  return units.map((u) => ({
    ...u,
    certificate:
      rows.find(
        (w) =>
          (w.kind === "REPAIR" || w.productId === u.product.id) &&
          serialKeys(w.serials).includes(u.serial),
      ) ?? null,
  }));
}

/* --------------------------------------------------------- one product */

export async function getStockItem(id: string) {
  const staff = await requireStaff();
  if (!UUID.test(id)) return null;
  const product = await prisma.product.findUnique({
    where: { id },
    select: { ...productSelect, stockStatus: true, status: true },
  });
  if (!product) return null;
  const [
    levels,
    known,
    missing,
    units,
    bought,
    sent,
    changes,
    promised,
    costs,
  ] = await Promise.all([
    stockLevels([id]),
    knownSerials([id]),
    linesMissingSerials([id]),
    prisma.stockSerial.findMany({
      where: { productId: id },
      orderBy: { serial: "asc" },
      take: 1000,
      select: unitSelect,
    }),
    prisma.purchaseItem.findMany({
      where: {
        productId: id,
        purchase: { status: { in: ["ORDERED", "RECEIVED"] } },
      },
      select: {
        id: true,
        quantity: true,
        purchase: {
          select: {
            id: true,
            number: true,
            status: true,
            orderDate: true,
            expectedDate: true,
            receivedDate: true,
            supplier: { select: { name: true } },
          },
        },
      },
    }),
    prisma.deliveryItem.findMany({
      where: {
        productId: id,
        delivery: { status: { in: ["DISPATCHED", "DELIVERED"] } },
      },
      select: {
        id: true,
        quantity: true,
        delivery: {
          select: {
            id: true,
            number: true,
            date: true,
            name: true,
            company: true,
          },
        },
      },
    }),
    prisma.stockAdjustment.findMany({
      where: { productId: id },
      orderBy: { id: "desc" },
      include: { staff: { select: { name: true } } },
    }),
    prisma.orderItem.findMany({
      where: {
        productId: id,
        order: { status: { in: ["CONFIRMED", "SHIPPED"] } },
      },
      select: {
        quantity: true,
        order: {
          select: { id: true, number: true, name: true, company: true },
        },
        deliveryItems: {
          where: { delivery: { status: { in: ["DISPATCHED", "DELIVERED"] } } },
          select: { quantity: true },
        },
      },
    }),
    staff.role === "ADMIN" ? stockCosts([id], true) : null,
  ]);
  const level = levelOf(levels, id);
  const history = [
    ...bought
      .filter((b) => b.purchase.status === "RECEIVED")
      .map((b) => ({
        key: b.id,
        date: b.purchase.receivedDate ?? b.purchase.orderDate,
        quantity: b.quantity,
        label: b.purchase.number,
        href: `/admin/purchases/${b.purchase.id}` as string | null,
        detail: `From ${b.purchase.supplier.name}`,
        serials: null as string | null,
      })),
    ...sent.map((s) => ({
      key: s.id,
      date: s.delivery.date,
      quantity: -s.quantity,
      label: s.delivery.number,
      href: `/admin/deliveries/${s.delivery.id}`,
      detail: `To ${s.delivery.company || s.delivery.name}`,
      serials: null,
    })),
    ...changes.map((c) => ({
      key: c.id,
      date: c.date,
      quantity: c.quantity,
      label: stockReasonName[c.reason],
      href: null,
      detail: [c.notes, c.staff?.name].filter(Boolean).join(" · "),
      serials: c.reason === "COUNT" ? null : c.serials,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());
  const unitCost = costs?.get(id);
  return {
    id: product.id,
    name: shownProduct(product),
    detail: [
      product.brand && caps(product.brand.name),
      product.model && `Model ${caps(product.model)}`,
    ]
      .filter(Boolean)
      .join(" · "),
    image: product.images[0]?.url ?? null,
    stockStatus: product.stockStatus,
    serials: Boolean(product.serialsSince),
    reorderLevel: product.reorderLevel,
    level,
    low: isLow(level, product.reorderLevel),
    problems: stockProblems(
      level,
      product,
      known.get(id) ?? 0,
      missing.reduce((n, m) => n + m.missing, 0),
    ),
    challansMissing: [
      ...new Map(missing.map((m) => [m.delivery.id, m.delivery])).values(),
    ],
    units: units.map(toUnit),
    incoming: bought
      .filter((b) => b.purchase.status === "ORDERED")
      .map((b) => ({ ...b.purchase, quantity: b.quantity, line: b.id })),
    promised: promised.flatMap((o) => {
      const left =
        o.quantity - o.deliveryItems.reduce((n, d) => n + d.quantity, 0);
      return left > 0 ? [{ ...o.order, quantity: left }] : [];
    }),
    history: history.slice(0, 100),
    cost: unitCost
      ? {
          unit: Math.round(unitCost),
          total: Math.round(unitCost * Math.max(0, level.onHand)),
        }
      : null,
    isAdmin: staff.role === "ADMIN",
  };
}

/** A short line for the product's edit page. */
export async function productStock(id: string) {
  await requireStaff();
  return levelOf(await stockLevels([id]), id);
}

/* ------------------------------------------------------- on documents */

/**
 * Stock for a challan's products. `deliveryId`: an existing challan, whose own units count as
 * available to it.
 */
export async function stockForChallan(
  productIds: string[],
  deliveryId: string | null = null,
): Promise<Map<string, LineStock>> {
  await requireStaff();
  const ids = [...new Set(productIds)];
  if (!ids.length) return new Map();
  const [levels, products, units, mine] = await Promise.all([
    stockLevels(ids),
    prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, serialsSince: true },
    }),
    prisma.stockSerial.findMany({
      where: {
        productId: { in: ids },
        OR: [onShelf, ...(deliveryId ? [{ deliveryId }] : [])],
      },
      orderBy: { serial: "asc" },
      select: {
        productId: true,
        serial: true,
        purchaseId: true,
        addedById: true,
      },
    }),
    deliveryId
      ? prisma.deliveryItem.groupBy({
          by: ["productId"],
          where: {
            deliveryId,
            productId: { in: ids },
            delivery: { status: { in: ["DISPATCHED", "DELIVERED"] } },
          },
          _sum: { quantity: true },
        })
      : [],
  ]);
  return new Map(
    products.map((p) => {
      const level = levelOf(levels, p.id);
      const own = mine.find((m) => m.productId === p.id)?._sum.quantity ?? 0;
      return [
        p.id,
        {
          productId: p.id,
          counted: level.counted,
          onHand: level.onHand + own,
          serials: Boolean(p.serialsSince),
          units: units
            .filter(
              (u) => u.productId === p.id && (u.purchaseId || u.addedById),
            )
            .map((u) => u.serial),
        },
      ];
    }),
  );
}

/** A received purchase's products with the serial numbers entered for them. */
export async function purchaseSerials(purchaseId: string) {
  await requireStaff();
  if (!UUID.test(purchaseId)) return [];
  const [items, units] = await Promise.all([
    prisma.purchaseItem.findMany({
      where: { purchaseId, productId: { not: null } },
      orderBy: { position: "asc" },
      select: {
        name: true,
        brand: true,
        model: true,
        quantity: true,
        product: { select: { id: true, serialsSince: true } },
      },
    }),
    prisma.stockSerial.findMany({
      where: { purchaseId },
      orderBy: { serial: "asc" },
      select: {
        serial: true,
        productId: true,
        deliveryId: true,
        removedById: true,
      },
    }),
  ]);
  const rows = new Map<
    string,
    {
      productId: string;
      name: string;
      quantity: number;
      followed: boolean;
      /** Still here: can be changed. */
      here: string[];
      /** Delivered or taken out since. */
      gone: string[];
    }
  >();
  for (const i of items) {
    if (!i.product) continue;
    const id = i.product.id;
    const row = rows.get(id);
    if (row) {
      row.quantity += i.quantity;
      continue;
    }
    const mine = units.filter((u) => u.productId === id);
    const left = (u: (typeof mine)[number]) =>
      Boolean(u.deliveryId || u.removedById);
    rows.set(id, {
      productId: id,
      name: shownName(i.name, i.brand, i.model),
      quantity: i.quantity,
      followed: Boolean(i.product.serialsSince),
      here: mine.filter((u) => !left(u)).map((u) => u.serial),
      gone: mine.filter(left).map((u) => u.serial),
    });
  }
  return [...rows.values()];
}

/** A challan's lines as the serial number form and the stock warnings need them. */
export async function challanSerials(deliveryId: string) {
  await requireStaff();
  if (!UUID.test(deliveryId)) return [];
  const items = await prisma.deliveryItem.findMany({
    where: { deliveryId },
    orderBy: { position: "asc" },
    select: {
      id: true,
      productId: true,
      name: true,
      brand: true,
      model: true,
      quantity: true,
      serials: true,
    },
  });
  const stock = await stockForChallan(
    items.flatMap((i) => (i.productId ? [i.productId] : [])),
    deliveryId,
  );
  return items.map((i) => ({
    id: i.id,
    name: shownName(i.name, i.brand, i.model),
    quantity: i.quantity,
    serials: i.serials ?? "",
    stock: (i.productId && stock.get(i.productId)) || null,
  }));
}

// src/lib/admin/stock-levels.ts
// Works out stock from the documents: received purchases + recorded changes − challans that
// went out. Nothing is stored twice, so editing or undoing a document corrects the stock.
// Not a "use server" file: callers check the session.
import "server-only";
import { prisma } from "@/lib/prisma";
import { noStock, type StockLevel } from "@/lib/stock/stock";
import type { Prisma } from "../../../generated/prisma/client";

/** The client, or a transaction. */
export type Db = Prisma.TransactionClient;

const OUT = ["DISPATCHED", "DELIVERED"] as const;
const OPEN_ORDER = ["CONFIRMED", "SHIPPED"] as const;

/** Stock of these products, or of every product with any stock record. */
export async function stockLevels(ids?: string[], db: Db = prisma) {
  const levels = new Map<string, StockLevel>();
  if (ids && !ids.length) return levels;
  const productId = ids ? { in: ids } : { not: null };
  const [bought, out, changes, promised] = await Promise.all([
    db.purchaseItem.findMany({
      where: {
        productId,
        purchase: { status: { in: ["ORDERED", "RECEIVED"] } },
      },
      select: {
        productId: true,
        quantity: true,
        purchase: { select: { status: true } },
      },
    }),
    db.deliveryItem.groupBy({
      by: ["productId"],
      where: { productId, delivery: { status: { in: [...OUT] } } },
      _sum: { quantity: true },
    }),
    db.stockAdjustment.groupBy({
      by: ["productId"],
      where: ids ? { productId: { in: ids } } : {},
      _sum: { quantity: true },
    }),
    db.orderItem.findMany({
      where: { productId, order: { status: { in: [...OPEN_ORDER] } } },
      select: {
        productId: true,
        quantity: true,
        deliveryItems: {
          where: { delivery: { status: { in: [...OUT] } } },
          select: { quantity: true },
        },
      },
    }),
  ]);
  const of = (id: string) => {
    const had = levels.get(id);
    if (had) return had;
    const fresh = { ...noStock };
    levels.set(id, fresh);
    return fresh;
  };
  for (const b of bought) {
    if (!b.productId) continue;
    const s = of(b.productId);
    if (b.purchase.status === "RECEIVED") {
      s.onHand += b.quantity;
      s.counted = true;
    } else s.incoming += b.quantity;
  }
  for (const c of changes) {
    const s = of(c.productId);
    s.onHand += c._sum.quantity ?? 0;
    s.counted = true;
  }
  for (const d of out)
    if (d.productId) of(d.productId).onHand -= d._sum.quantity ?? 0;
  for (const o of promised) {
    if (!o.productId) continue;
    const sent = o.deliveryItems.reduce((n, d) => n + d.quantity, 0);
    of(o.productId).promised += Math.max(0, o.quantity - sent);
  }
  return levels;
}

export const levelOf = (
  levels: Map<string, StockLevel>,
  id: string,
): StockLevel => levels.get(id) ?? noStock;

/** Units on the shelf: not on a challan, not taken out, and their purchase has arrived. */
export const onShelf: Prisma.StockSerialWhereInput = {
  deliveryId: null,
  removedById: null,
  OR: [{ purchaseId: null }, { purchase: { status: "RECEIVED" } }],
};

/** On the shelf, or picked for a challan that hasn't left: what onHand counts. */
export const inHouse: Prisma.StockSerialWhereInput = {
  removedById: null,
  AND: [
    { OR: [{ deliveryId: null }, { delivery: { status: "DRAFT" } }] },
    { OR: [{ purchaseId: null }, { purchase: { status: "RECEIVED" } }] },
  ],
};

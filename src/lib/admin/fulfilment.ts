// src/lib/admin/fulfilment.ts
// What has left the warehouse against a sales order, and keeping the order's status in
// step with its delivery challans:
//   something dispatched or delivered → Shipped; every unit delivered → Delivered.
// Cancelled orders are left alone. Orders without challans keep their manual status.
import "server-only";
import { shownName } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import { goesBack, repairStage } from "@/lib/repairs/repairs";
import type { Prisma } from "../../../generated/prisma/client";
import type { OrderStatus } from "../../../generated/prisma/enums";
import { orderStatusName } from "./labels";
import type { Db } from "./stock-levels";

export type OrderLine = {
  orderItemId: string;
  productId: string | null;
  name: string;
  model: string;
  brand: string;
  unit: string;
  /** What it includes, one per line. */
  inTheBox: string;
  ordered: number;
  /** On challans that aren't cancelled (other than `excludeDeliveryId`). */
  delivered: number;
  /** The customer's equipment this line is the repair of. */
  repairs: RepairPiece[];
};

/** A repair job as a challan sees it. */
export type RepairPiece = {
  id: string;
  number: string;
  serial: string | null;
  accessories: string | null;
  /** Finished one way or the other. */
  ready: boolean;
  /** Already on another challan. */
  away: boolean;
};

export const repairPieceSelect = {
  id: true,
  number: true,
  serial: true,
  accessories: true,
  status: true,
  quotation: { select: { status: true } },
  deliveryItem: { select: { deliveryId: true } },
} satisfies Prisma.RepairJobSelect;

export const toRepairPiece = (
  r: Prisma.RepairJobGetPayload<{ select: typeof repairPieceSelect }>,
  deliveryId: string | null,
): RepairPiece => ({
  id: r.id,
  number: r.number,
  serial: r.serial,
  accessories: r.accessories,
  ready: goesBack(repairStage(r)),
  away: r.deliveryItem !== null && r.deliveryItem.deliveryId !== deliveryId,
});

/**
 * The order's lines with what's already been sent. Model, brand, unit and includes come from the
 * quotation the order was made from (matched by name), else from the catalogue.
 */
export async function orderLines(
  orderId: string,
  excludeDeliveryId: string | null = null,
  db: Db = prisma,
): Promise<OrderLine[]> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          productId: true,
          productName: true,
          quantity: true,
          product: {
            select: {
              model: true,
              includes: true,
              brand: { select: { name: true } },
            },
          },
          deliveryItems: {
            where: {
              delivery: {
                status: { not: "CANCELLED" },
                ...(excludeDeliveryId
                  ? { id: { not: excludeDeliveryId } }
                  : {}),
              },
            },
            select: { quantity: true },
          },
        },
      },
      quotation: {
        select: {
          items: {
            orderBy: { position: "asc" },
            select: {
              name: true,
              model: true,
              brand: true,
              unit: true,
              inTheBox: true,
              details: true,
            },
          },
          repairJobs: {
            orderBy: { number: "asc" },
            select: { ...repairPieceSelect, productName: true },
          },
        },
      },
    },
  });
  if (!order) return [];
  const quoted = [...(order.quotation?.items ?? [])];
  const jobs = [...(order.quotation?.repairJobs ?? [])];
  /** Takes out the jobs a line is about, so each is on one line only. */
  const take = (is: (j: (typeof jobs)[number]) => boolean) => {
    const mine = jobs.filter(is);
    for (const j of mine) jobs.splice(jobs.indexOf(j), 1);
    return mine.map((j) => toRepairPiece(j, excludeDeliveryId));
  };
  const lines = order.items.map((i) => {
    const qi = quoted.findIndex(
      (q) => q.name.toLowerCase() === i.productName.toLowerCase(),
    );
    const q = qi >= 0 ? quoted.splice(qi, 1)[0] : null;
    const model = q?.model || i.product?.model || "";
    const brand = q?.brand || i.product?.brand?.name || "";
    return {
      orderItemId: i.id,
      productId: i.productId,
      name: shownName(i.productName, brand, model),
      model,
      brand,
      unit: q?.unit || "pcs",
      // As quoted (staff may have trimmed the list), else the catalogue's
      inTheBox: q ? (q.inTheBox ?? "") : (i.product?.includes ?? []).join("\n"),
      ordered: i.quantity,
      delivered: i.deliveryItems.reduce((n, d) => n + d.quantity, 0),
      // The quotation line names its repair jobs
      repairs: take((j) => Boolean(q?.details?.includes(j.number))),
    };
  });
  // Staff may have rewritten the text: then by name, or the only line there is
  for (const l of lines) {
    if (l.repairs.length || !jobs.length) continue;
    l.repairs = take(
      (j) =>
        lines.length === 1 ||
        l.name.toLowerCase().includes(j.productName.toLowerCase()),
    );
  }
  return lines;
}

/**
 * Moves the order to Shipped / Delivered (or back) to match its challans. Runs in the save's
 * transaction, with the order held. True when it moved: tell the customer once it's saved.
 */
export async function syncOrderFromDeliveries(
  db: Db,
  orderId: string,
  staffId: string,
  because: string,
): Promise<boolean> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      status: true,
      items: {
        select: {
          quantity: true,
          deliveryItems: {
            select: { quantity: true, delivery: { select: { status: true } } },
          },
        },
      },
    },
  });
  if (!order || order.status === "CANCELLED" || !order.items.length)
    return false;

  const sum = (
    rows: { quantity: number; delivery: { status: string } }[],
    states: string[],
  ) =>
    rows
      .filter((r) => states.includes(r.delivery.status))
      .reduce((n, r) => n + r.quantity, 0);
  const allDelivered = order.items.every(
    (i) => sum(i.deliveryItems, ["DELIVERED"]) >= i.quantity,
  );
  const anyOut = order.items.some(
    (i) => sum(i.deliveryItems, ["DISPATCHED", "DELIVERED"]) > 0,
  );

  let to: OrderStatus | null = null;
  if (allDelivered) to = "DELIVERED";
  else if (anyOut) to = "SHIPPED";
  // Challans undone (cancelled or deleted): step back from what they had set
  else if (order.status === "SHIPPED" || order.status === "DELIVERED")
    to = "CONFIRMED";
  if (!to || to === order.status) return false;

  await db.order.update({ where: { id: orderId }, data: { status: to } });
  await db.activity.create({
    data: {
      subjectType: "ORDER",
      subjectId: orderId,
      staffId,
      action: "status",
      detail: `${orderStatusName[order.status]} → ${orderStatusName[to]} (${because})`,
    },
  });
  return true;
}

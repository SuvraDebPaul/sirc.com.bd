// src/lib/admin/fulfilment.ts
// What has left the warehouse against a sales order, and keeping the order's status in
// step with its delivery challans:
//   something dispatched or delivered → Shipped; every unit delivered → Delivered.
// Cancelled orders are left alone. Orders without challans keep their manual status.
import "server-only";
import { emailOrderStatus, sendLater } from "@/lib/mail/alerts";
import { prisma } from "@/lib/prisma";
import type { OrderStatus } from "../../../generated/prisma/enums";
import { logActivity } from "./activity-log";
import { orderStatusName } from "./labels";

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
};

/**
 * The order's lines with what's already been sent. Model, brand, unit and includes come from the
 * quotation the order was made from (matched by name), else from the catalogue.
 */
export async function orderLines(
  orderId: string,
  excludeDeliveryId: string | null = null,
): Promise<OrderLine[]> {
  const order = await prisma.order.findUnique({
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
            },
          },
        },
      },
    },
  });
  if (!order) return [];
  const quoted = [...(order.quotation?.items ?? [])];
  return order.items.map((i) => {
    const qi = quoted.findIndex((q) => q.name === i.productName);
    const q = qi >= 0 ? quoted.splice(qi, 1)[0] : null;
    return {
      orderItemId: i.id,
      productId: i.productId,
      name: i.productName,
      model: q?.model || i.product?.model || "",
      brand: q?.brand || i.product?.brand?.name || "",
      unit: q?.unit || "pcs",
      // As quoted (staff may have trimmed the list), else the catalogue's
      inTheBox: q ? (q.inTheBox ?? "") : (i.product?.includes ?? []).join("\n"),
      ordered: i.quantity,
      delivered: i.deliveryItems.reduce((n, d) => n + d.quantity, 0),
    };
  });
}

/** Moves the order to Shipped / Delivered (or back) to match its challans. */
export async function syncOrderFromDeliveries(
  orderId: string,
  staffId: string,
  because: string,
) {
  const order = await prisma.order.findUnique({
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
  if (!order || order.status === "CANCELLED" || !order.items.length) return;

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
  else if (order.status === "PENDING") to = null;
  if (!to || to === order.status) return;

  const { count } = await prisma.order.updateMany({
    where: { id: orderId, status: order.status },
    data: { status: to },
  });
  if (!count) return;
  await logActivity(
    "ORDER",
    orderId,
    staffId,
    "status",
    `${orderStatusName[order.status]} → ${orderStatusName[to]} (${because})`,
  );
  sendLater(() => emailOrderStatus(orderId));
}

// src/lib/admin/deliveries.ts
// Reads for the delivery challan pages. Every function checks the session itself.
import "server-only";
import { formatPhone } from "@/lib/admin/format";
import { requireStaff } from "@/lib/auth/session";
import type { DeliveryFormValues } from "@/lib/deliveries/form";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import { dayOf, dhakaToday } from "@/lib/quotations/dates";
import { getSalesSettings } from "@/lib/settings";
import type { Prisma } from "../../../generated/prisma/client";
import type { DeliveryStatus } from "../../../generated/prisma/enums";
import { orderLines } from "./fulfilment";
import { deliveryStatuses } from "./labels";
import { peekDocumentCounter } from "./numbering";
import { PAGE_SIZE } from "./queries";
import { stockForChallan } from "./stock";

const UUID = /^[0-9a-f-]{36}$/i;

export async function listDeliveries(params: {
  status?: string;
  q?: string;
  page?: string;
}) {
  await requireStaff();
  const status = deliveryStatuses.find((s) => s === params.status);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const term = params.q?.trim().slice(0, 100);
  const phone = term ? normalisePhone(term) : null;
  const where: Prisma.DeliveryWhereInput = {
    ...(status ? { status } : {}),
    ...(term
      ? {
          OR: [
            { number: { contains: term.toUpperCase() } },
            { order: { number: { contains: term.toUpperCase() } } },
            {
              order: {
                quotation: {
                  customerPo: {
                    number: { contains: term, mode: "insensitive" },
                  },
                },
              },
            },
            { trackingRef: { contains: term, mode: "insensitive" } },
            { name: { contains: term, mode: "insensitive" } },
            { company: { contains: term, mode: "insensitive" } },
            ...(phone ? [{ phone }] : []),
            {
              items: {
                some: { serials: { contains: term, mode: "insensitive" } },
              },
            },
          ],
        }
      : {}),
  };
  const [rows, total, counts, waiting] = await Promise.all([
    prisma.delivery.findMany({
      where,
      orderBy: [{ date: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        status: true,
        date: true,
        name: true,
        company: true,
        method: true,
        trackingRef: true,
        order: { select: { id: true, number: true } },
        items: { select: { quantity: true } },
      },
    }),
    prisma.delivery.count({ where }),
    prisma.delivery.groupBy({ by: ["status"], _count: true }),
    ordersAwaitingDelivery(),
  ]);
  return {
    rows: rows.map((r) => ({
      ...r,
      units: r.items.reduce((n, i) => n + i.quantity, 0),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count]),
    ) as Partial<Record<DeliveryStatus, number>>,
    waiting,
  };
}

/** Confirmed orders with something still to send (oldest first, up to 8). */
export async function ordersAwaitingDelivery(take = 8) {
  const orders = await prisma.order.findMany({
    where: { status: { in: ["CONFIRMED", "SHIPPED"] } },
    orderBy: { createdAt: "asc" },
    take: 60,
    select: {
      id: true,
      number: true,
      name: true,
      company: true,
      createdAt: true,
      items: {
        select: {
          quantity: true,
          deliveryItems: {
            where: { delivery: { status: { not: "CANCELLED" } } },
            select: { quantity: true },
          },
        },
      },
    },
  });
  return orders
    .map((o) => ({
      id: o.id,
      number: o.number,
      customer: o.company || o.name,
      createdAt: o.createdAt,
      remaining: o.items.reduce(
        (n, i) =>
          n +
          Math.max(
            0,
            i.quantity - i.deliveryItems.reduce((m, d) => m + d.quantity, 0),
          ),
        0,
      ),
    }))
    .filter((o) => o.remaining > 0)
    .slice(0, take);
}

/** A new challan for what's left on the order; null if there's nothing to send. */
export async function newDeliveryValues(
  orderId: string,
): Promise<DeliveryFormValues | "nothing-left" | null> {
  await requireStaff();
  if (!UUID.test(orderId)) return null;
  const [order, lines, counter, sales] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        number: true,
        status: true,
        name: true,
        company: true,
        phone: true,
        address: true,
        area: true,
        district: true,
        quotation: { select: { number: true } },
      },
    }),
    orderLines(orderId),
    peekDocumentCounter("delivery"),
    getSalesSettings(),
  ]);
  if (!order || order.status === "CANCELLED") return null;
  if (!lines.some((l) => l.ordered > l.delivered)) return "nothing-left";
  const stock = await stockForChallan(
    lines.flatMap((l) => (l.productId ? [l.productId] : [])),
  );
  return {
    id: null,
    number: counter.preview,
    orderId: order.id,
    orderNumber: order.number,
    quotationNumber: order.quotation?.number ?? null,
    date: dhakaToday(),
    name: order.name,
    company: order.company ?? "",
    phone: formatPhone(order.phone),
    address: [order.address, order.area, order.district]
      .filter(Boolean)
      .join(", "),
    method: sales.deliveryMethods[0] ?? "",
    trackingRef: "",
    notes: "",
    accessories: "",
    lines: lines.map((l) => ({
      orderItemId: l.orderItemId,
      name: l.name,
      model: l.model,
      brand: l.brand,
      unit: l.unit,
      ordered: l.ordered,
      delivered: l.delivered,
      quantity: Math.max(0, l.ordered - l.delivered),
      inTheBox: l.inTheBox,
      serials: "",
      stock: (l.productId && stock.get(l.productId)) || null,
    })),
    methods: sales.deliveryMethods,
  };
}

/** An existing challan for editing; null when it can't be edited any more. */
export async function deliveryFormValues(
  id: string,
): Promise<DeliveryFormValues | null> {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const d = await prisma.delivery.findUnique({
    where: { id },
    include: {
      items: true,
      order: {
        select: { number: true, quotation: { select: { number: true } } },
      },
    },
  });
  if (!d || (d.status !== "DRAFT" && d.status !== "DISPATCHED")) return null;
  const [lines, sales] = await Promise.all([
    orderLines(d.orderId, d.id),
    getSalesSettings(),
  ]);
  const stock = await stockForChallan(
    lines.flatMap((l) => (l.productId ? [l.productId] : [])),
    d.id,
  );
  return {
    id: d.id,
    number: d.number,
    orderId: d.orderId,
    orderNumber: d.order.number,
    quotationNumber: d.order.quotation?.number ?? null,
    date: dayOf(d.date),
    name: d.name,
    company: d.company ?? "",
    phone: formatPhone(d.phone),
    address: d.address,
    method: d.method ?? "",
    trackingRef: d.trackingRef ?? "",
    notes: d.notes ?? "",
    accessories: d.accessories ?? "",
    lines: lines.map((l) => {
      const mine = d.items.find((i) => i.orderItemId === l.orderItemId);
      return {
        orderItemId: l.orderItemId,
        name: l.name,
        model: mine?.model ?? l.model,
        brand: mine?.brand ?? l.brand,
        unit: mine?.unit ?? l.unit,
        ordered: l.ordered,
        delivered: l.delivered,
        quantity: mine?.quantity ?? 0,
        inTheBox: mine ? (mine.inTheBox ?? "") : l.inTheBox,
        serials: mine?.serials ?? "",
        stock: (l.productId && stock.get(l.productId)) || null,
      };
    }),
    methods: sales.deliveryMethods,
  };
}

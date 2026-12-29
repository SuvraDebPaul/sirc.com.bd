// src/lib/admin/sales/deliveries.ts
// Reads for the delivery challan pages. Every function checks the session itself.
import { PAGE_SIZE } from "@/lib/admin/shared/list-params";
import { pageNumber } from "@/lib/admin/shared/list-query";
import "server-only";
import type { Prisma } from "@db/client";
import type { DeliveryStatus } from "@db/enums";
import { io } from "next/cache";
import { repairLine, repairsToReturn } from "@/lib/admin/after-sales/repairs";
import { dhakaDayStart } from "@/lib/admin/shared/dhaka";
import { deliveryStatuses } from "@/lib/admin/shared/labels";
import { peekDocumentCounter } from "@/lib/admin/shared/numbering";
import { stockForChallan } from "@/lib/admin/stock/stock";
import { requireStaff } from "@/lib/auth/session";
import { caps, shownItem, shownItemSelect } from "@/lib/catalog/naming";
import { dayOf, dhakaToday } from "@/lib/dates";
import type { DeliveryFormValues } from "@/lib/deliveries/form";
import { splitLines } from "@/lib/documents/text";
import { formatPhone, normalisePhone } from "@/lib/forms/phone";
import { prisma } from "@/lib/prisma";
import { getSalesSettings } from "@/lib/settings";
import { type OrderLine, orderLines } from "./fulfilment";

const UUID = /^[0-9a-f-]{36}$/i;

const liveInvoices = {
  where: { status: { not: "VOID" } },
} satisfies Prisma.Order$invoicesArgs;

export async function listDeliveries(params: {
  status?: string;
  q?: string;
  page?: string;
}) {
  await requireStaff();
  const status = deliveryStatuses.find((s) => s === params.status);
  const page = pageNumber(params.page);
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
              items: {
                some: {
                  repairJobs: {
                    some: { number: { contains: term.toUpperCase() } },
                  },
                },
              },
            },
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
  const [rows, total, counts] = await Promise.all([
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
        phone: true,
        method: true,
        trackingRef: true,
        dispatchedAt: true,
        receivedBy: true,
        order: {
          select: {
            id: true,
            number: true,
            _count: { select: { invoices: liveInvoices } },
            quotation: {
              select: { _count: { select: { invoices: liveInvoices } } },
            },
          },
        },
        items: {
          orderBy: { position: "asc" },
          select: {
            name: true,
            brand: true,
            model: true,
            quantity: true,
            repairJobs: { select: { number: true } },
          },
        },
      },
    }),
    prisma.delivery.count({ where }),
    prisma.delivery.groupBy({ by: ["status"], _count: true }),
  ]);
  return {
    rows: rows.map((r) => ({
      ...r,
      /** Its order has no invoice yet, neither its own nor its quotation's. */
      toInvoice:
        r.order !== null &&
        !r.order._count.invoices &&
        !r.order.quotation?._count.invoices,
      repairs: r.items.flatMap((i) => i.repairJobs.map((j) => j.number)),
      units: r.items.reduce((n, i) => n + i.quantity, 0),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count]),
    ) as Partial<Record<DeliveryStatus, number>>,
  };
}

/** Confirmed orders with something still to send, oldest first. */
async function ordersAwaitingDelivery() {
  const orders = await prisma.order.findMany({
    where: { status: { in: ["CONFIRMED", "SHIPPED"] } },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: {
      id: true,
      number: true,
      status: true,
      name: true,
      company: true,
      phone: true,
      district: true,
      createdAt: true,
      items: {
        orderBy: { id: "asc" },
        select: {
          productName: true,
          ...shownItemSelect,
          quantity: true,
          deliveryItems: {
            where: { delivery: { status: { not: "CANCELLED" } } },
            select: { quantity: true },
          },
        },
      },
      quotation: {
        select: {
          repairJobs: { select: { status: true, deliveryItemId: true } },
        },
      },
    },
  });
  return orders
    .filter((o) => {
      // Equipment still being repaired isn't waiting for a challan
      const here = (o.quotation?.repairJobs ?? []).filter(
        (r) => !r.deliveryItemId && r.status !== "RETURNED",
      );
      return !here.length || here.some((r) => r.status === "READY");
    })
    .map((o) => {
      const items = o.items
        .map((i) => ({
          name: shownItem(i),
          left:
            i.quantity - i.deliveryItems.reduce((m, d) => m + d.quantity, 0),
        }))
        .filter((i) => i.left > 0);
      return {
        ...o,
        /** What's not on a challan yet. */
        items,
        remaining: items.reduce((n, i) => n + i.left, 0),
      };
    })
    .filter((o) => o.remaining > 0);
}

/** The figures above the deliveries list, and the orders waiting for a challan. */
export async function getDeliveryFigures() {
  const staff = await requireStaff();
  await io();
  const today = dhakaToday();
  const [waiting, open, thisMonth] = await Promise.all([
    ordersAwaitingDelivery(),
    prisma.delivery.findMany({
      where: { status: { in: ["DRAFT", "DISPATCHED"] } },
      select: { status: true, date: true, dispatchedAt: true },
    }),
    prisma.delivery.count({
      where: {
        status: "DELIVERED",
        deliveredAt: { gte: dhakaDayStart(`${today.slice(0, 7)}-01`) },
      },
    }),
  ]);
  const drafts = open.filter((d) => d.status === "DRAFT");
  const out = open
    .filter((d) => d.status === "DISPATCHED")
    .map((d) => (d.dispatchedAt ? dhakaToday(d.dispatchedAt) : dayOf(d.date)))
    .sort();
  return {
    staff,
    waiting,
    draft: drafts.length,
    /** Still here though the challan's date has passed. */
    draftLate: drafts.filter((d) => dayOf(d.date) < today).length,
    out: out.length,
    /** The day the longest one on the way left. */
    oldestOut: out.at(0) ?? null,
    thisMonth,
  };
}

/** An order line, or a repaired piece, in the form's shape. */
const formLine = (
  l: OrderLine,
  stock: Awaited<ReturnType<typeof stockForChallan>>,
) => ({
  lineId: l.orderItemId,
  repairs: l.repairs.map((r) => r.number),
  unfinished: l.repairs.filter((r) => !r.ready && !r.away).map((r) => r.number),
  name: l.name,
  model: caps(l.model),
  brand: caps(l.brand),
  unit: l.unit,
  ordered: l.ordered,
  delivered: l.delivered,
  stock: (l.productId && stock.get(l.productId)) || null,
});

/** What's suggested to go now: everything left, but only repairs that are finished. */
function suggested(l: OrderLine) {
  const left = Math.max(0, l.ordered - l.delivered);
  const ready = l.repairs.filter((r) => r.ready && !r.away);
  const waiting = l.repairs.some((r) => !r.ready && !r.away);
  const quantity = waiting ? Math.min(left, ready.length) : left;
  const going = ready.slice(0, quantity);
  return {
    quantity,
    serials: going.flatMap((r) => r.serial ?? []).join("\n"),
    // Their own equipment: what came with it goes back too
    inTheBox: going.some((r) => r.accessories)
      ? going.flatMap((r) => splitLines(r.accessories)).join("\n")
      : l.inTheBox,
  };
}

/** A challan for repaired equipment that goes back without a sales order. */
export async function returnDeliveryValues(
  jobId: string,
): Promise<DeliveryFormValues | null> {
  await requireStaff();
  if (!UUID.test(jobId)) return null;
  const [jobs, counter, sales] = await Promise.all([
    repairsToReturn({ job: jobId }),
    peekDocumentCounter("delivery"),
    getSalesSettings(),
  ]);
  if (!jobs.length) return null;
  const [r] = jobs;
  return {
    id: null,
    number: counter.preview,
    orderId: null,
    orderNumber: null,
    quotationNumber: null,
    date: dhakaToday(),
    name: r.name,
    company: r.company ?? "",
    phone: formatPhone(r.phone),
    address: r.address ?? "",
    method: sales.deliveryMethods[0] ?? "",
    trackingRef: "",
    notes: "",
    accessories: "",
    lines: jobs.map(repairLine).map((l) => ({
      ...formLine(l, new Map()),
      ...suggested(l),
    })),
    methods: sales.deliveryMethods,
  };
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
    lines: lines.map((l) => ({ ...formLine(l, stock), ...suggested(l) })),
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
      items: { include: { repairJobs: { select: { id: true } } } },
      order: {
        select: { number: true, quotation: { select: { number: true } } },
      },
    },
  });
  if (!d || (d.status !== "DRAFT" && d.status !== "DISPATCHED")) return null;
  const [lines, sales] = await Promise.all([
    d.orderId
      ? orderLines(d.orderId, d.id)
      : repairsToReturn({ delivery: d.id }).then((r) => r.map(repairLine)),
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
    orderNumber: d.order?.number ?? null,
    quotationNumber: d.order?.quotation?.number ?? null,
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
      const mine = d.items.find((i) =>
        d.orderId
          ? i.orderItemId === l.orderItemId
          : i.repairJobs.some((r) => r.id === l.orderItemId),
      );
      if (!mine) return { ...formLine(l, stock), ...suggested(l), quantity: 0 };
      return {
        ...formLine(l, stock),
        model: mine.model ?? l.model,
        brand: mine.brand ?? l.brand,
        unit: mine.unit ?? l.unit,
        quantity: mine.quantity,
        inTheBox: mine.inTheBox ?? "",
        serials: mine.serials ?? "",
      };
    }),
    methods: sales.deliveryMethods,
  };
}

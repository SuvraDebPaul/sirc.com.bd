// src/lib/admin/queries.ts
// Reads for the back office. Every function checks the session itself, so a page that
// forgets requireStaff() still can't leak data.
import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { getStaffBadge, requireStaff } from "@/lib/auth/session";
import { poSelect } from "@/lib/customer-po/po";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import { dhakaToday } from "@/lib/quotations/dates";
import type {
  ActivitySubject,
  LeadStatus,
  OrderStatus,
  Prisma,
} from "../../../generated/prisma/client";
import { startOfTomorrowDhaka } from "./dhaka";
import { leadSources, leadStatuses, orderStatuses } from "./labels";

export const PAGE_SIZE = 25;

type ListParams = { status?: string; q?: string; page?: string };

const pageNumber = (page?: string) =>
  Math.max(1, Math.min(1000, Number.parseInt(page ?? "1", 10) || 1));

/** Search by reference, phone (any format), name or company. */
function textSearch(q: string | undefined, refField: "number" | "reference") {
  const term = q?.trim().slice(0, 100);
  if (!term) return undefined;
  const phone = normalisePhone(term);
  return [
    { [refField]: { contains: term.toUpperCase() } },
    { phone: phone ?? { contains: term.replace(/\D/g, "") || term } },
    { name: { contains: term, mode: "insensitive" as const } },
    { company: { contains: term, mode: "insensitive" as const } },
  ];
}

/* ---------------------------------------------------------------- orders */

export async function listOrders(params: ListParams) {
  await requireStaff();
  const status = orderStatuses.find((s) => s === params.status);
  const page = pageNumber(params.page);
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(params.q?.trim()
      ? {
          OR: [
            ...(textSearch(params.q, "number") ?? []),
            {
              quotation: {
                customerPo: {
                  number: {
                    contains: params.q.trim().slice(0, 100),
                    mode: "insensitive",
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [rows, total, counts] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        status: true,
        name: true,
        company: true,
        phone: true,
        district: true,
        total: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ["status"], _count: true }),
  ]);

  return {
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count]),
    ) as Partial<Record<OrderStatus, number>>,
  };
}

export async function getOrder(id: string) {
  await requireStaff();
  return prisma.order.findUnique({
    where: { id },
    include: {
      quotation: { select: { id: true, number: true, customerPo: poSelect } },
      invoices: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          number: true,
          status: true,
          dueDate: true,
          total: true,
        },
      },
      deliveries: {
        orderBy: [{ date: "asc" }, { number: "asc" }],
        select: {
          id: true,
          number: true,
          status: true,
          date: true,
          items: { select: { quantity: true } },
        },
      },
      items: {
        orderBy: { id: "asc" },
        include: {
          product: { select: { slug: true } },
          deliveryItems: {
            where: { delivery: { status: { not: "CANCELLED" } } },
            select: {
              quantity: true,
              delivery: { select: { status: true } },
            },
          },
        },
      },
    },
  });
}

/** Earlier orders from the same phone number, for repeat-customer context. */
export async function otherOrdersFor(phone: string, excludeId: string) {
  await requireStaff();
  return prisma.order.findMany({
    where: { phone, id: { not: excludeId } },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true,
      number: true,
      status: true,
      total: true,
      createdAt: true,
    },
  });
}

/* ----------------------------------------------------------------- leads */

export async function listLeads(params: ListParams & { source?: string }) {
  await requireStaff();
  const status = leadStatuses.find((s) => s === params.status);
  const source = leadSources.find((s) => s === params.source);
  const page = pageNumber(params.page);
  const where: Prisma.QuoteRequestWhereInput = {
    ...(status ? { status } : {}),
    ...(source ? { source } : {}),
    ...(params.q ? { OR: textSearch(params.q, "reference") } : {}),
  };

  const [rows, total, counts] = await Promise.all([
    prisma.quoteRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        reference: true,
        kind: true,
        status: true,
        name: true,
        company: true,
        phone: true,
        city: true,
        service: true,
        categorySlug: true,
        source: true,
        createdAt: true,
        assignedTo: { select: { name: true } },
        items: { select: { productName: true, quantity: true }, take: 2 },
        _count: { select: { items: true } },
      },
    }),
    prisma.quoteRequest.count({ where }),
    prisma.quoteRequest.groupBy({ by: ["status"], _count: true }),
  ]);

  return {
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    source,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count]),
    ) as Partial<Record<LeadStatus, number>>,
  };
}

export async function getLead(id: string) {
  await requireStaff();
  return prisma.quoteRequest.findUnique({
    where: { id },
    include: {
      createdBy: { select: { name: true } },
      assignedTo: { select: { id: true, name: true, designation: true } },
      items: {
        orderBy: { id: "asc" },
        include: {
          product: {
            select: {
              slug: true,
              sku: true,
              price: true,
              priceMode: true,
              brand: { select: { name: true } },
            },
          },
        },
      },
    },
  });
}

export async function otherLeadsFor(phone: string, excludeId: string) {
  await requireStaff();
  return prisma.quoteRequest.findMany({
    where: { phone, id: { not: excludeId } },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { id: true, reference: true, status: true, createdAt: true },
  });
}

/* -------------------------------------------------------------- activity */

export async function getActivities(
  subjectType: ActivitySubject,
  subjectId: string,
) {
  await requireStaff();
  return prisma.activity.findMany({
    where: { subjectType, subjectId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      action: true,
      detail: true,
      createdAt: true,
      staff: { select: { name: true } },
    },
  });
}

/* -------------------------------------------------------------- overview */

/** Start of today and of this month in Bangladesh time (UTC+6, no DST). */
function dhakaStarts() {
  const offset = 6 * 3_600_000;
  const local = new Date(Date.now() + offset);
  const today = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate(),
  );
  const month = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1);
  return { today: new Date(today - offset), month: new Date(month - offset) };
}

/** Days shown in the overview's activity chart, today included. */
const ACTIVITY_DAYS = 14;

/**
 * Orders and quote requests per Bangladesh calendar day for the last ACTIVITY_DAYS days,
 * oldest first, with empty days filled in.
 */
async function getDailyActivity(today: Date) {
  const from = new Date(today.getTime() - (ACTIVITY_DAYS - 1) * 86_400_000);
  const rows = await prisma.$queryRaw<
    { day: string; orders: number; leads: number }[]
  >`
    with o as (
      select to_char("createdAt" at time zone 'UTC' at time zone 'Asia/Dhaka', 'YYYY-MM-DD') as day, count(*)::int as n
      from orders where "createdAt" >= ${from} group by 1
    ), l as (
      select to_char("createdAt" at time zone 'UTC' at time zone 'Asia/Dhaka', 'YYYY-MM-DD') as day, count(*)::int as n
      from quote_requests where "createdAt" >= ${from} group by 1
    )
    select coalesce(o.day, l.day) as day, coalesce(o.n, 0) as orders, coalesce(l.n, 0) as leads
    from o full join l on o.day = l.day`;
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
    // `from` is midnight in Dhaka; shift by 6 h so the UTC date is the Dhaka date
    const day = new Date(from.getTime() + i * 86_400_000 + 6 * 3_600_000)
      .toISOString()
      .slice(0, 10);
    const r = byDay.get(day);
    return { day, orders: r?.orders ?? 0, leads: r?.leads ?? 0 };
  });
}

/** Catalogue numbers that need attention, for the overview. */
async function getCatalogueHealth() {
  const [byStatus, noPhoto, outOfStock, noBrand, onRequest] = await Promise.all(
    [
      prisma.product.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.product.count({ where: { images: { none: {} } } }),
      prisma.product.count({ where: { stockStatus: "OUT_OF_STOCK" } }),
      prisma.product.count({ where: { brandId: null } }),
      prisma.product.count({ where: { priceMode: "QUOTE" } }),
    ],
  );
  const count = (s: string) =>
    byStatus.find((g) => g.status === s)?._count._all ?? 0;
  return {
    total: byStatus.reduce((n, g) => n + g._count._all, 0),
    published: count("ACTIVE"),
    drafts: count("DRAFT"),
    noPhoto,
    outOfStock,
    noBrand,
    onRequest,
  };
}

/**
 * Badges for the sidebar: orders waiting to be confirmed and quote requests with no reply.
 * Zeros when signed out. Cached per request, so the desktop and mobile menus share one read.
 */
export const getNavCounts = cache(async () => {
  await io();
  if (!(await getStaffBadge()))
    return {
      pendingOrders: 0,
      newLeads: 0,
      acceptedQuotes: 0,
      followUps: 0,
      overdueInvoices: 0,
      inTransit: 0,
      billsDue: 0,
    };
  const [
    pendingOrders,
    newLeads,
    acceptedQuotes,
    followUps,
    overdueInvoices,
    inTransit,
    billsDue,
  ] = await Promise.all([
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.quoteRequest.count({ where: { status: "NEW" } }),
    prisma.quotation.count({ where: { status: "ACCEPTED", orderId: null } }),
    prisma.customer.count({
      where: { followUpAt: { lt: startOfTomorrowDhaka() } },
    }),
    prisma.invoice.count({
      where: {
        status: { in: ["SENT", "PARTIALLY_PAID"] },
        dueDate: { lt: new Date(`${dhakaToday()}T00:00:00Z`) },
      },
    }),
    prisma.delivery.count({ where: { status: "DISPATCHED" } }),
    prisma.purchase.count({
      where: {
        status: { in: ["ORDERED", "RECEIVED"] },
        dueDate: { lt: new Date(`${dhakaToday()}T00:00:00Z`) },
        amountPaid: { lt: prisma.purchase.fields.total },
      },
    }),
  ]);
  return {
    pendingOrders,
    newLeads,
    acceptedQuotes,
    followUps,
    overdueInvoices,
    inTransit,
    billsDue,
  };
});

export type NavCounts = Awaited<ReturnType<typeof getNavCounts>>;

export async function getOverview() {
  const staff = await requireStaff();
  const { today, month } = dhakaStarts();

  const [
    newLeads,
    pendingOrders,
    toShip,
    ordersToday,
    leadsToday,
    recentOrders,
    recentLeads,
    revenue,
  ] = await Promise.all([
    prisma.quoteRequest.count({ where: { status: "NEW" } }),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.order.count({ where: { status: "CONFIRMED" } }),
    prisma.order.count({ where: { createdAt: { gte: today } } }),
    prisma.quoteRequest.count({ where: { createdAt: { gte: today } } }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        number: true,
        status: true,
        name: true,
        total: true,
        createdAt: true,
      },
    }),
    prisma.quoteRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        reference: true,
        status: true,
        name: true,
        company: true,
        createdAt: true,
      },
    }),
    // Money figures are for admins only
    staff.role === "ADMIN"
      ? prisma.order.aggregate({
          where: { status: "DELIVERED", createdAt: { gte: month } },
          _sum: { total: true },
          _count: true,
        })
      : null,
  ]);

  const [daily, orderGroups, leadGroups, catalogue] = await Promise.all([
    getDailyActivity(today),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.quoteRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    getCatalogueHealth(),
  ]);
  const orderCount = new Map(orderGroups.map((g) => [g.status, g._count._all]));
  const leadCount = new Map(leadGroups.map((g) => [g.status, g._count._all]));

  return {
    staff,
    daily,
    ordersByStatus: orderStatuses.map((status) => ({
      status,
      count: orderCount.get(status) ?? 0,
    })),
    leadsByStatus: leadStatuses.map((status) => ({
      status,
      count: leadCount.get(status) ?? 0,
    })),
    catalogue,
    newLeads,
    pendingOrders,
    toShip,
    ordersToday,
    leadsToday,
    recentOrders,
    recentLeads,
    revenue: revenue
      ? { total: revenue._sum.total ?? 0, orders: revenue._count }
      : null,
  };
}

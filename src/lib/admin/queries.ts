// src/lib/admin/queries.ts
// Reads for the back office. Every function checks the session itself, so a page that
// forgets requireStaff() still can't leak data.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import type {
  ActivitySubject,
  LeadStatus,
  OrderStatus,
  Prisma,
} from "../../../generated/prisma/client";
import { leadStatuses, orderStatuses } from "./labels";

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
    ...(params.q ? { OR: textSearch(params.q, "number") } : {}),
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
      items: {
        orderBy: { id: "asc" },
        include: { product: { select: { slug: true } } },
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

export async function listLeads(params: ListParams) {
  await requireStaff();
  const status = leadStatuses.find((s) => s === params.status);
  const page = pageNumber(params.page);
  const where: Prisma.QuoteRequestWhereInput = {
    ...(status ? { status } : {}),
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
        createdAt: true,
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

  return {
    staff,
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

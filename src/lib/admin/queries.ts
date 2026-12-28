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
import { addDays, dhakaToday } from "@/lib/quotations/dates";
import { quotationResults } from "@/lib/reports/outlook";
import type {
  ActivitySubject,
  LeadStatus,
  OrderStatus,
  Prisma,
} from "../../../generated/prisma/client";
import { backupsLate } from "./backups";
import { startOfTomorrowDhaka } from "./dhaka";
import {
  leadSources,
  leadStatuses,
  type OrderBilling,
  orderBillings,
  orderStatuses,
} from "./labels";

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

/** Orders billed this far. An invoice can hang on the quotation, made before the order. */
function billedAs(billing: OrderBilling): Prisma.OrderWhereInput {
  const some = (invoice: Prisma.InvoiceWhereInput): Prisma.OrderWhereInput => ({
    OR: [
      { invoices: { some: invoice } },
      { quotation: { is: { invoices: { some: invoice } } } },
    ],
  });
  const open = some({ status: { in: ["DRAFT", "SENT", "PARTIALLY_PAID"] } });
  if (billing === "due")
    return some({ status: { in: ["SENT", "PARTIALLY_PAID"] } });
  if (billing === "paid")
    return { AND: [some({ status: "PAID" }), { NOT: open }] };
  return {
    AND: [
      { status: { not: "CANCELLED" } },
      { NOT: some({ status: { not: "VOID" } }) },
    ],
  };
}

/** The figures above the orders list. What the orders add up to is for admins only. */
export async function getOrderFigures() {
  const staff = await requireStaff();
  await io();
  const { month } = dhakaStarts();
  const [open, unbilled, thisMonth, oldest] = await Promise.all([
    prisma.order.groupBy({
      by: ["status"],
      where: { status: { in: ["PENDING", "CONFIRMED", "SHIPPED"] } },
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: { AND: [{ status: "DELIVERED" }, billedAs("none")] },
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.order.count({ where: { createdAt: { gte: month } } }),
    prisma.order.findFirst({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
  ]);
  const figure = (r?: {
    _count: { _all: number };
    _sum: { total: number | null };
  }) => ({
    count: r?._count._all ?? 0,
    /** Null for staff. */
    taka: staff.role === "ADMIN" ? (r?._sum.total ?? 0) : null,
  });
  const at = (status: OrderStatus) =>
    figure(open.find((r) => r.status === status));
  return {
    staff,
    pending: at("PENDING"),
    confirmed: at("CONFIRMED"),
    shipped: at("SHIPPED").count,
    unbilled: figure(unbilled),
    thisMonth,
    /** The day the longest unconfirmed one came in. */
    oldest: oldest ? dhakaToday(oldest.createdAt) : null,
  };
}

const orderInvoice = {
  where: { status: { not: "VOID" } },
  orderBy: { createdAt: "asc" },
  select: {
    id: true,
    status: true,
    total: true,
    credited: true,
    amountPaid: true,
  },
} satisfies Prisma.Order$invoicesArgs;

export async function listOrders(params: ListParams & { billing?: string }) {
  await requireStaff();
  const billing = orderBillings.find((b) => b === params.billing);
  const status = orderStatuses.find((s) => s === params.status);
  const page = pageNumber(params.page);
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(billing ? { AND: [billedAs(billing)] } : {}),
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
        items: {
          orderBy: { id: "asc" },
          select: { productName: true, quantity: true },
        },
        quotation: {
          select: {
            customerPo: { select: { number: true } },
            invoices: orderInvoice,
          },
        },
        invoices: orderInvoice,
        deliveries: {
          where: { status: { not: "CANCELLED" } },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            status: true,
            items: { select: { quantity: true } },
          },
        },
      },
    }),
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ["status"], _count: true }),
  ]);
  const saved = await prisma.reminder.findMany({
    where: { kind: "ORDER", subjectId: { in: rows.map((r) => r.id) } },
    select: { subjectId: true, remindAt: true, note: true },
  });
  const reminders = new Map(saved.map((r) => [r.subjectId, r]));

  return {
    billing,
    rows: rows.map((r) => ({
      ...r,
      invoices: uniqueById(r.invoices, r.quotation?.invoices),
      reminder: reminders.get(r.id) ?? null,
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count]),
    ) as Partial<Record<OrderStatus, number>>,
  };
}

/** The order's own invoices and those made from its quotation, each once. */
const uniqueById = <T extends { id: string }>(own: T[], more: T[] = []) => [
  ...new Map([...more, ...own].map((i) => [i.id, i])).values(),
];

export async function getOrder(id: string) {
  await requireStaff();
  const invoices = {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      number: true,
      status: true,
      dueDate: true,
      total: true,
      credited: true,
      amountPaid: true,
    },
  } satisfies Prisma.Order$invoicesArgs;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      quotation: {
        select: { id: true, number: true, customerPo: poSelect, invoices },
      },
      invoices,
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
          product: {
            select: {
              slug: true,
              images: {
                orderBy: { sortOrder: "asc" },
                take: 1,
                select: { url: true },
              },
            },
          },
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
  return (
    order && {
      ...order,
      invoices: uniqueById(order.invoices, order.quotation?.invoices),
    }
  );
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

/** Names for the services, solution areas and categories leads ask about, by slug. */
export async function leadTopics(
  leads: { service: string | null; categorySlug: string | null }[],
) {
  await requireStaff();
  const slugs = (values: (string | null)[]) =>
    [...new Set(values.filter((v) => v !== null && v !== ""))] as string[];
  const asked = slugs(leads.map((l) => l.service));
  const categorySlugs = slugs(leads.map((l) => l.categorySlug));
  // Drafts included; a slug with nothing behind it any more is shown as it is
  const [services, solutions, categories] = await Promise.all([
    asked.length
      ? prisma.service.findMany({
          where: { slug: { in: asked } },
          select: { slug: true, title: true },
        })
      : [],
    asked.length
      ? prisma.solution.findMany({
          where: { slug: { in: asked } },
          select: { slug: true, name: true },
        })
      : [],
    categorySlugs.length
      ? prisma.category.findMany({
          where: { slug: { in: categorySlugs } },
          select: { slug: true, name: true },
        })
      : [],
  ]);
  const service = new Map([
    ...solutions.map((s) => [s.slug, s.name] as const),
    ...services.map((s) => [s.slug, s.title] as const),
  ]);
  const category = new Map(categories.map((c) => [c.slug, c.name]));
  return (l: { service: string | null; categorySlug: string | null }) => ({
    service: l.service ? (service.get(l.service) ?? l.service) : null,
    category: l.categorySlug
      ? (category.get(l.categorySlug) ?? l.categorySlug)
      : null,
  });
}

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
        quotations: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, total: true, orderId: true },
        },
      },
    }),
    prisma.quoteRequest.count({ where }),
    prisma.quoteRequest.groupBy({ by: ["status"], _count: true }),
  ]);
  const [topics, saved] = await Promise.all([
    leadTopics(rows),
    prisma.reminder.findMany({
      where: { kind: "LEAD", subjectId: { in: rows.map((r) => r.id) } },
      select: { subjectId: true, remindAt: true, note: true },
    }),
  ]);
  const reminders = new Map(saved.map((r) => [r.subjectId, r]));

  return {
    rows: rows.map((r) => ({
      ...r,
      topic: topics(r),
      reminder: reminders.get(r.id) ?? null,
    })),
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

/** Days of leads the success rate looks back on. */
export const LEAD_RESULT_DAYS = 90;

/** The figures above the leads list. What the quotations add up to is for admins only. */
export async function getLeadFigures() {
  const staff = await requireStaff();
  await io();
  const { today, month } = dhakaStarts();
  const [open, thisMonth, oldest, decided, quoted] = await Promise.all([
    prisma.quoteRequest.groupBy({
      by: ["status"],
      where: { status: { in: ["NEW", "CONTACTED", "QUOTED"] } },
      _count: true,
    }),
    prisma.quoteRequest.count({ where: { createdAt: { gte: month } } }),
    prisma.quoteRequest.findFirst({
      where: { status: "NEW" },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
    prisma.quoteRequest.groupBy({
      by: ["status"],
      where: {
        status: { in: ["WON", "LOST"] },
        createdAt: {
          gte: new Date(today.getTime() - LEAD_RESULT_DAYS * 86_400_000),
        },
      },
      _count: true,
    }),
    staff.role === "ADMIN"
      ? prisma.quoteRequest.findMany({
          where: { status: "QUOTED" },
          select: {
            quotations: {
              where: { status: { in: ["SENT", "ACCEPTED"] } },
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { total: true },
            },
          },
        })
      : null,
  ]);
  const of = (rows: { status: LeadStatus; _count: number }[], s: LeadStatus) =>
    rows.find((r) => r.status === s)?._count ?? 0;
  const won = of(decided, "WON");
  return {
    staff,
    fresh: of(open, "NEW"),
    contacted: of(open, "CONTACTED"),
    quoted: of(open, "QUOTED"),
    /** Of the latest quotation on each; null for staff. */
    quotedTaka:
      quoted?.reduce((n, l) => n + (l.quotations[0]?.total ?? 0), 0) ?? null,
    thisMonth,
    /** The day the longest unanswered one came in. */
    oldest: oldest ? dhakaToday(oldest.createdAt) : null,
    won,
    decided: won + of(decided, "LOST"),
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
              images: {
                orderBy: { sortOrder: "asc" },
                take: 1,
                select: { url: true },
              },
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

/** Catalogue numbers that need attention, for the top of the products page. */
export async function getCatalogueHealth() {
  await requireStaff();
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
  const staff = await getStaffBadge();
  if (!staff)
    return {
      pendingOrders: 0,
      newLeads: 0,
      acceptedQuotes: 0,
      followUps: 0,
      overdueInvoices: 0,
      inTransit: 0,
      billsDue: 0,
      repairsToCheck: 0,
      backupLate: 0,
    };
  const [
    pendingOrders,
    newLeads,
    acceptedQuotes,
    followUps,
    overdueInvoices,
    inTransit,
    billsDue,
    repairsToCheck,
    backupLate,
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
        creditClosed: false,
      },
    }),
    prisma.repairJob.count({ where: { status: "RECEIVED" } }),
    staff.role === "ADMIN" ? backupsLate() : 0,
  ]);
  return {
    pendingOrders,
    newLeads,
    acceptedQuotes,
    followUps,
    overdueInvoices,
    inTransit,
    billsDue,
    repairsToCheck,
    backupLate,
  };
});

export type NavCounts = Awaited<ReturnType<typeof getNavCounts>>;

/** How far back the overview looks for how quotations ended. */
const RESULT_DAYS = 180;

/** The overview for everyone: the deals in hand by stage, how quotations end, the latest records. */
export async function getOverview() {
  const staff = await requireStaff();
  const { today } = dhakaStarts();
  // Money figures are for admins only
  const admin = staff.role === "ADMIN";
  const day = dhakaToday();
  const resultsFrom = new Date(`${addDays(day, -RESULT_DAYS)}T00:00:00Z`);
  const [
    leads,
    quotations,
    orders,
    toShip,
    onTheWay,
    invoices,
    recentOrders,
    recentLeads,
    daily,
    quoted,
  ] = await Promise.all([
    prisma.quoteRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.quotation.groupBy({
      by: ["status"],
      // Expired ones aren't waiting for an answer any more
      where: {
        orderId: null,
        OR: [
          { status: "ACCEPTED" },
          { status: "SENT", validUntil: { gte: new Date(`${day}T00:00:00Z`) } },
        ],
      },
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.order.groupBy({
      by: ["status"],
      where: { status: { in: ["PENDING", "CONFIRMED", "SHIPPED"] } },
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.order.count({ where: { status: "CONFIRMED" } }),
    prisma.delivery.count({ where: { status: "DISPATCHED" } }),
    prisma.invoice.aggregate({
      where: { status: { in: ["SENT", "PARTIALLY_PAID"] } },
      _count: { _all: true },
      _sum: { total: true, amountPaid: true, credited: true },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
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
      take: 5,
      select: {
        id: true,
        reference: true,
        status: true,
        name: true,
        company: true,
        createdAt: true,
      },
    }),
    getDailyActivity(today),
    prisma.quotation.findMany({
      where: { status: { not: "DRAFT" }, quoteDate: { gte: resultsFrom } },
      select: {
        status: true,
        total: true,
        quoteDate: true,
        sentAt: true,
        acceptedAt: true,
        declinedAt: true,
        validUntil: true,
      },
    }),
  ]);
  const leadsIn = (status: LeadStatus) =>
    leads.find((l) => l.status === status)?._count._all ?? 0;
  const sent = quotations.find((q) => q.status === "SENT");
  const sum = invoices._sum;
  return {
    staff,
    daily,
    results: quotationResults(
      quoted.flatMap((q) =>
        q.status === "DRAFT"
          ? []
          : {
              status: q.status,
              total: admin ? q.total : 0,
              sentAt: q.sentAt ?? q.quoteDate,
              answeredAt: q.status === "DECLINED" ? q.declinedAt : q.acceptedAt,
              validUntil: q.validUntil.toISOString().slice(0, 10),
            },
      ),
      day,
    ),
    recentOrders,
    recentLeads,
    pipeline: {
      leads: leadsIn("NEW") + leadsIn("CONTACTED"),
      newLeads: leadsIn("NEW"),
      quotations: sent?._count._all ?? 0,
      quoted: admin ? (sent?._sum.total ?? 0) : null,
      accepted:
        quotations.find((q) => q.status === "ACCEPTED")?._count._all ?? 0,
      orders: orders.reduce((n, o) => n + o._count._all, 0),
      ordered: admin
        ? orders.reduce((n, o) => n + (o._sum.total ?? 0), 0)
        : null,
      pending: orders.find((o) => o.status === "PENDING")?._count._all ?? 0,
      toShip,
      onTheWay,
      invoices: invoices._count._all,
      unpaid: admin
        ? (sum.total ?? 0) - (sum.amountPaid ?? 0) - (sum.credited ?? 0)
        : null,
    },
  };
}

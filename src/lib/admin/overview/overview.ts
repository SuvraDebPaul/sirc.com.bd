// src/lib/admin/overview/overview.ts
// What the overview shows, and the counts in the menu.
import "server-only";
import type { LeadStatus } from "@db/client";
import { io } from "next/cache";
import { cache } from "react";
import { backupsLate } from "@/lib/admin/settings/backups";
import { startOfTomorrowDhaka } from "@/lib/admin/shared/dhaka";
import { getStaffBadge, requireStaff } from "@/lib/auth/session";
import { addDays, dayDate, dhakaToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { quotationResults } from "@/lib/reports/outlook";

/** Start of today and of this month in Bangladesh time (UTC+6, no DST). */
export function dhakaStarts() {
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

const NOTHING_WAITS = {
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

/**
 * Badges for the sidebar: orders waiting to be confirmed and quote requests with no reply.
 * Zeros when signed out. Cached per request, so the desktop and mobile menus share one read.
 */
export const getNavCounts = cache(async () => {
  await io();
  const staff = await getStaffBadge();
  if (!staff) return NOTHING_WAITS;
  const today = dhakaToday();
  // Every page of the back office asks this, so it's one question
  const [[counts], backupLate] = await Promise.all([
    prisma.$queryRaw<[Omit<typeof NOTHING_WAITS, "backupLate">]>`
      select
        (select count(*)::int from orders where status = 'PENDING') as "pendingOrders",
        (select count(*)::int from quote_requests where status = 'NEW') as "newLeads",
        (select count(*)::int from quotations
          where status = 'ACCEPTED' and "orderId" is null) as "acceptedQuotes",
        (select count(*)::int from customers
          where "followUpAt" < ${startOfTomorrowDhaka()}) as "followUps",
        (select count(*)::int from invoices
          where status in ('SENT', 'PARTIALLY_PAID') and "dueDate" < ${today}::date) as "overdueInvoices",
        (select count(*)::int from deliveries where status = 'DISPATCHED') as "inTransit",
        (select count(*)::int from purchases
          where status in ('ORDERED', 'RECEIVED') and "dueDate" < ${today}::date
            and "amountPaid" < total and not "creditClosed") as "billsDue",
        (select count(*)::int from repair_jobs where status = 'RECEIVED') as "repairsToCheck"`,
    staff.role === "ADMIN" ? backupsLate() : 0,
  ]);
  return { ...counts, backupLate };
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
  const resultsFrom = dayDate(addDays(day, -RESULT_DAYS));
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
          { status: "SENT", validUntil: { gte: dayDate(day) } },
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

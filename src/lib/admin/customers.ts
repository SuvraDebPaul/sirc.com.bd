// src/lib/admin/customers.ts
// Reads for the customer pages. Every function checks the session itself.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";
import { customerBalance } from "./billing";
import { startOfTomorrowDhaka } from "./dhaka";
import { PAGE_SIZE } from "./queries";

/** List filters: everyone, follow-ups due (today or overdue), follow-ups later on. */
export const customerViews = ["due", "scheduled"] as const;
export type CustomerView = (typeof customerViews)[number];

/** Company, name, email, Company ID, mobile, or any contact person's name, email or mobile. */
export function customerTextSearch(q: string): Prisma.CustomerWhereInput {
  const term = q.trim().slice(0, 100);
  const phone = normalisePhone(term);
  const digits = term.replace(/\D/g, "");
  return {
    OR: [
      { name: { contains: term, mode: "insensitive" } },
      { company: { contains: term, mode: "insensitive" } },
      { email: { contains: term, mode: "insensitive" } },
      { taxId: { contains: term, mode: "insensitive" } },
      phone
        ? { phone }
        : digits.length >= 4
          ? { phone: { contains: digits } }
          : { phone: term },
      {
        contacts: {
          some: {
            OR: [
              { name: { contains: term, mode: "insensitive" } },
              { email: { contains: term, mode: "insensitive" } },
              phone
                ? { phone }
                : digits.length >= 4
                  ? { phone: { contains: digits } }
                  : { phone: term },
            ],
          },
        },
      },
    ],
  };
}

export async function listCustomers(params: {
  view?: string;
  q?: string;
  page?: string;
}) {
  await requireStaff();
  const view = customerViews.find((v) => v === params.view);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const tomorrow = startOfTomorrowDhaka();
  const byView: Record<CustomerView, Prisma.CustomerWhereInput> = {
    due: { followUpAt: { lt: tomorrow } },
    scheduled: { followUpAt: { gte: tomorrow } },
  };
  const where: Prisma.CustomerWhereInput = {
    ...(view ? byView[view] : {}),
    ...(params.q?.trim() ? customerTextSearch(params.q) : {}),
  };

  const [rows, total, all, due, scheduled] = await Promise.all([
    prisma.customer.findMany({
      where,
      orderBy: view
        ? [{ followUpAt: "asc" }, { lastSeenAt: "desc" }]
        : { lastSeenAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        company: true,
        phone: true,
        city: true,
        followUpAt: true,
        followUpNote: true,
        lastSeenAt: true,
        _count: {
          select: { orders: true, quoteRequests: true, quotations: true },
        },
      },
    }),
    prisma.customer.count({ where }),
    prisma.customer.count(),
    prisma.customer.count({ where: byView.due }),
    prisma.customer.count({ where: byView.scheduled }),
  ]);

  // Delivered order value per customer on this page
  const spent = rows.length
    ? await prisma.order.groupBy({
        by: ["customerId"],
        where: {
          customerId: { in: rows.map((r) => r.id) },
          status: "DELIVERED",
        },
        _sum: { total: true },
      })
    : [];
  const spentBy = new Map(spent.map((s) => [s.customerId, s._sum.total ?? 0]));

  return {
    rows: rows.map((r) => ({ ...r, spent: spentBy.get(r.id) ?? 0 })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    view,
    counts: { all, due, scheduled },
    tomorrow,
  };
}

export async function getCustomer(id: string) {
  const me = await requireStaff();
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      contacts: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          salutation: true,
          name: true,
          designation: true,
          department: true,
          phone: true,
          email: true,
        },
      },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          number: true,
          status: true,
          total: true,
          createdAt: true,
          _count: { select: { items: true } },
        },
      },
      quoteRequests: {
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          reference: true,
          status: true,
          createdAt: true,
          items: { select: { productName: true }, take: 1 },
          _count: { select: { items: true } },
        },
      },
      quotations: {
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          number: true,
          status: true,
          total: true,
          validUntil: true,
          createdAt: true,
        },
      },
      invoices: {
        orderBy: [{ invoiceDate: "desc" }, { number: "desc" }],
        take: 25,
        select: {
          id: true,
          number: true,
          status: true,
          invoiceDate: true,
          dueDate: true,
          total: true,
          amountPaid: true,
        },
      },
      deliveries: {
        orderBy: [{ date: "desc" }, { number: "desc" }],
        take: 25,
        select: {
          id: true,
          number: true,
          date: true,
          status: true,
          order: { select: { number: true } },
          items: { select: { quantity: true } },
        },
      },
      payments: {
        orderBy: [{ date: "desc" }, { number: "desc" }],
        take: 25,
        select: {
          id: true,
          number: true,
          date: true,
          mode: true,
          amount: true,
        },
      },
    },
  });
  if (!customer) return null;
  const [delivered, balance] = await Promise.all([
    prisma.order.aggregate({
      where: { customerId: id, status: "DELIVERED" },
      _sum: { total: true },
      _count: true,
    }),
    customerBalance(id),
  ]);
  return {
    ...customer,
    balance,
    canDelete: me.role === "ADMIN",
    delivered: {
      total: delivered._sum.total ?? 0,
      count: delivered._count,
    },
  };
}

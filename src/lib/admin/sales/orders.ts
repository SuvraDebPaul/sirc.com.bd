// src/lib/admin/sales/orders.ts
// Reading website and sales orders for the back office.
import { remindersFor } from "@/lib/admin/shared/list-query";
import "server-only";
import type { OrderStatus, Prisma } from "@db/client";
import { io } from "next/cache";
import { dhakaStarts } from "@/lib/admin/overview/overview";
import {
  type OrderBilling,
  orderBillings,
  orderStatuses,
} from "@/lib/admin/shared/labels";
import {
  type ListParams,
  PAGE_SIZE,
  pageNumber,
  textSearch,
} from "@/lib/admin/shared/list-params";
import { requireStaff } from "@/lib/auth/session";
import { shownItemSelect } from "@/lib/catalog/naming";
import { dhakaToday } from "@/lib/dates";
import { poSelect } from "@/lib/documents/customer-po";
import { prisma } from "@/lib/prisma";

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
          select: {
            productName: true,
            ...shownItemSelect,
            quantity: true,
          },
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
  const reminders = await remindersFor("ORDER", rows);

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
              ...shownItemSelect.product.select,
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

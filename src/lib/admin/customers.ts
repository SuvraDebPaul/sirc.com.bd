// src/lib/admin/customers.ts
// Reads for the customer pages. Every function checks the session itself.
import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { requireStaff } from "@/lib/auth/session";
import { shownItem, shownItemSelect } from "@/lib/catalog/naming";
import { poSelect } from "@/lib/customer-po/po";
import { normalisePhone } from "@/lib/forms/fields";
import { invoiceDue } from "@/lib/invoices/terms";
import { unusedOf } from "@/lib/payments/unused";
import { prisma } from "@/lib/prisma";
import { addDays, dayOf, dhakaToday } from "@/lib/quotations/dates";
import type { Prisma } from "../../../generated/prisma/client";
import { customerAdvance } from "./billing";
import { customerAdvances } from "./credit-source";
import { dhakaDayStart, startOfTomorrowDhaka } from "./dhaka";
import { PAGE_SIZE } from "./queries";
import { repairLineSelect } from "./repairs";

/** List filters: everyone, follow-ups due (today or overdue), follow-ups later on. */
export const customerViews = ["due", "scheduled"] as const;
export type CustomerView = (typeof customerViews)[number];

/** What else the list can be narrowed to. */
export const customerShows = ["owing", "advance", "new", "quiet"] as const;
export type CustomerShow = (typeof customerShows)[number];

export const customerShowName: Record<CustomerShow, string> = {
  owing: "Owes money",
  advance: "Has an advance",
  new: "No order yet",
  quiet: "Gone quiet",
};

/** A buyer who hasn't ordered or asked for anything this long has gone quiet. */
export const QUIET_DAYS = 90;

const realOrders = {
  where: { status: { not: "CANCELLED" } },
} satisfies Prisma.Customer$ordersArgs;

const quiet = (): Prisma.CustomerWhereInput => ({
  orders: { some: realOrders.where },
  lastSeenAt: { lt: dhakaDayStart(addDays(dhakaToday(), -QUIET_DAYS)) },
});

const openInvoice = {
  status: { in: ["SENT", "PARTIALLY_PAID"] },
} satisfies Prisma.InvoiceWhereInput;

/** Open invoices added up: what's to pay, and how much of it is past its date. */
function owed(
  invoices: {
    status: Parameters<typeof invoiceDue>[0]["status"];
    dueDate: Date;
    total: number;
    credited: number;
    amountPaid: number;
  }[],
) {
  const today = dhakaToday();
  const late = invoices.filter((i) => dayOf(i.dueDate) < today);
  const sum = (list: typeof invoices) =>
    list.reduce((n, i) => n + invoiceDue(i), 0);
  return {
    due: sum(invoices),
    overdue: sum(late),
    overdueInvoices: late.length,
  };
}

const owedSelect = {
  status: true,
  dueDate: true,
  total: true,
  credited: true,
  amountPaid: true,
} as const;

/** Per customer, what they owe and what they have with us. Read once per page. */
const customerMoney = cache(async () => {
  const [invoices, payments] = await Promise.all([
    prisma.invoice.findMany({
      where: openInvoice,
      select: { ...owedSelect, customerId: true },
    }),
    customerAdvances(),
  ]);
  const byCustomer = new Map<string, typeof invoices>();
  for (const i of invoices) {
    if (!i.customerId) continue;
    byCustomer.set(i.customerId, [...(byCustomer.get(i.customerId) ?? []), i]);
  }
  const owing = new Map([...byCustomer].map(([id, list]) => [id, owed(list)]));
  const advances = new Map<string, number>();
  for (const p of payments)
    advances.set(p.customerId, (advances.get(p.customerId) ?? 0) + p.left);
  return { owing, advances };
});

/** The figures above the customers list. What they add up to is for admins only. */
export async function getCustomerFigures() {
  const staff = await requireStaff();
  await io();
  const today = dhakaToday();
  const [all, fresh, ordered, due, late, silent, { owing }] = await Promise.all(
    [
      prisma.customer.count(),
      prisma.customer.count({
        where: { createdAt: { gte: dhakaDayStart(`${today.slice(0, 7)}-01`) } },
      }),
      prisma.customer.count({
        where: { orders: { some: realOrders.where } },
      }),
      prisma.customer.count({
        where: { followUpAt: { lt: startOfTomorrowDhaka() } },
      }),
      prisma.customer.count({
        where: { followUpAt: { lt: dhakaDayStart(today) } },
      }),
      prisma.customer.count({ where: quiet() }),
      customerMoney(),
    ],
  );
  const debts = [...owing.values()].filter((o) => o.due > 0);
  return {
    staff,
    all,
    fresh,
    ordered,
    due,
    late,
    quiet: silent,
    owing: {
      count: debts.length,
      /** Null for staff. */
      taka:
        staff.role === "ADMIN" ? debts.reduce((n, o) => n + o.due, 0) : null,
    },
    overdue: debts.filter((o) => o.overdue > 0).length,
  };
}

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
  show?: string;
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
  const show = customerShows.find((s) => s === params.show);
  const { owing, advances } = await customerMoney();
  const byShow = (s: CustomerShow): Prisma.CustomerWhereInput => {
    switch (s) {
      case "owing":
        return {
          id: { in: [...owing].flatMap(([id, o]) => (o.due > 0 ? [id] : [])) },
        };
      case "advance":
        return { id: { in: [...advances.keys()] } };
      case "new":
        return { orders: { none: realOrders.where } };
      case "quiet":
        return quiet();
    }
  };
  const where: Prisma.CustomerWhereInput = {
    ...(view ? byView[view] : {}),
    ...(show ? byShow(show) : {}),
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
        orders: {
          ...realOrders,
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            items: {
              take: 2,
              select: {
                productName: true,
                ...shownItemSelect,
                quantity: true,
              },
            },
            _count: { select: { items: true } },
          },
        },
        quoteRequests: {
          where: { items: { some: {} } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            items: {
              take: 2,
              select: {
                productName: true,
                ...shownItemSelect,
                quantity: true,
              },
            },
            _count: { select: { items: true } },
          },
        },
        _count: { select: { orders: realOrders, quotations: true } },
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
    rows: rows.map(({ orders, quoteRequests, _count, ...r }) => {
      const latest = orders[0] ?? quoteRequests[0];
      const more = latest ? latest._count.items - latest.items.length : 0;
      return {
        ...r,
        ...(owing.get(r.id) ?? { due: 0, overdue: 0, overdueInvoices: 0 }),
        advance: advances.get(r.id) ?? 0,
        spent: spentBy.get(r.id) ?? 0,
        orderCount: _count.orders,
        quotationCount: _count.quotations,
        /** The day to get back to them, "YYYY-MM-DD". */
        followUp: r.followUpAt ? dhakaToday(r.followUpAt) : null,
        /** What they ordered last, or asked about when they never ordered. */
        last: latest?.items.length
          ? {
              ordered: orders.length > 0,
              what:
                latest.items
                  .map((i) => `${i.quantity} × ${shownItem(i)}`)
                  .join(", ") + (more > 0 ? ` and ${more} more` : ""),
            }
          : null,
      };
    }),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    view,
    show,
    counts: { all, due, scheduled },
  };
}

const poInvoices = {
  where: { status: { not: "VOID" } },
  select: { id: true, total: true, credited: true, amountPaid: true },
} as const satisfies Prisma.Quotation$invoicesArgs;

type PoInvoice = {
  id: string;
  total: number;
  credited: number;
  amountPaid: number;
};

type PoRow = {
  id: string;
  number: string;
  date: Date;
  fileName: string | null;
  payments: {
    amount: number;
    allocations: { amount: number }[];
    refunds: { amount: unknown }[];
  }[];
  quotation: {
    id: string;
    number: string;
    total: number;
    invoices: PoInvoice[];
    order: {
      id: string;
      number: string;
      total: number;
      items: { quantity: number }[];
      deliveries: { items: { quantity: number }[] }[];
      invoices: PoInvoice[];
    } | null;
  };
};

/** How far one PO has come: units delivered, money invoiced, received and still due. */
export function poProgress(po: PoRow) {
  const { quotation: q, payments, ...rest } = po;
  const units = (items: { quantity: number }[]) =>
    items.reduce((n, i) => n + i.quantity, 0);
  // An invoice can hang off the quotation, the order or both: count it once
  const invoices = [
    ...new Map(
      [...q.invoices, ...(q.order?.invoices ?? [])].map((i) => [i.id, i]),
    ).values(),
  ];
  const total = q.order?.total ?? q.total;
  const advance = payments.reduce((n, p) => n + unusedOf(p), 0);
  const invoiced = invoices.reduce((n, i) => n + i.total, 0);
  const credited = invoices.reduce((n, i) => n + i.credited, 0);
  const received = invoices.reduce((n, i) => n + i.amountPaid, 0) + advance;
  return {
    ...rest,
    quotation: { id: q.id, number: q.number },
    order: q.order ? { id: q.order.id, number: q.order.number } : null,
    total,
    ordered: units(q.order?.items ?? []),
    delivered: units(q.order?.deliveries.flatMap((d) => d.items) ?? []),
    invoiced,
    received,
    due: Math.max(0, Math.max(total, invoiced) - credited - received),
  };
}

export async function getCustomer(id: string) {
  const staff = await requireStaff();
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          orders: true,
          quoteRequests: true,
          quotations: true,
          invoices: true,
          deliveries: true,
          payments: true,
          warranties: true,
          repairJobs: true,
        },
      },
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
          items: {
            select: { productName: true, ...shownItemSelect },
            take: 1,
          },
          _count: { select: { items: true } },
        },
      },
      purchaseOrders: {
        orderBy: { date: "desc" },
        take: 25,
        select: {
          ...poSelect.select,
          payments: {
            select: {
              amount: true,
              allocations: { select: { amount: true } },
              refunds: { select: { amount: true } },
            },
          },
          quotation: {
            select: {
              id: true,
              number: true,
              total: true,
              invoices: poInvoices,
              order: {
                select: {
                  id: true,
                  number: true,
                  total: true,
                  items: { select: { quantity: true } },
                  deliveries: {
                    where: { status: "DELIVERED" },
                    select: { items: { select: { quantity: true } } },
                  },
                  invoices: poInvoices,
                },
              },
            },
          },
        },
      },
      repairJobs: {
        orderBy: [{ receivedOn: "desc" }, { number: "desc" }],
        take: 25,
        select: repairLineSelect,
      },
      warranties: {
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          number: true,
          productName: true,
          brand: true,
          model: true,
          endDate: true,
          voidedAt: true,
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
          credited: true,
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
  const [delivered, advance, open, orderCount] = await Promise.all([
    prisma.order.aggregate({
      where: { customerId: id, status: "DELIVERED" },
      _sum: { total: true },
      _count: true,
    }),
    customerAdvance(id),
    prisma.invoice.findMany({
      where: { ...openInvoice, customerId: id },
      select: owedSelect,
    }),
    prisma.order.count({ where: { ...realOrders.where, customerId: id } }),
  ]);
  return {
    ...customer,
    staff,
    purchaseOrders: customer.purchaseOrders.map(poProgress),
    ...owed(open),
    advance,
    /** Not the cancelled ones. */
    orderCount,
    canDelete: staff.role === "ADMIN",
    delivered: {
      total: delivered._sum.total ?? 0,
      count: delivered._count,
    },
  };
}

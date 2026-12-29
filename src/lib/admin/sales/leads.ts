// src/lib/admin/sales/leads.ts
// Reading leads: requests from the website and the ones staff add, for the list, their page
// and the form.
import "server-only";
import type { LeadStatus, Prisma } from "@db/client";
import { io } from "next/cache";
import { dhakaStarts } from "@/lib/admin/overview/overview";
import { leadSources, leadStatuses } from "@/lib/admin/shared/labels";
import {
  type ListParams,
  PAGE_SIZE,
  pageNumber,
  textSearch,
} from "@/lib/admin/shared/list-params";
import { requireStaff } from "@/lib/auth/session";
import { shownItem, shownItemSelect } from "@/lib/catalog/naming";
import { dhakaToday } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import type { LeadFormOptions, LeadFormValues } from "@/lib/leads/form";
import { prisma } from "@/lib/prisma";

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
        items: {
          select: { productName: true, ...shownItemSelect, quantity: true },
          take: 2,
        },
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
              ...shownItemSelect.product.select,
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

/* ---------------------------------------------------------------- the form */

const UUID = /^[0-9a-f-]{36}$/i;
const key = () => Math.random().toString(36).slice(2, 10);

export async function leadFormOptions(): Promise<LeadFormOptions> {
  await requireStaff();
  const [staff, services, solutions] = await Promise.all([
    prisma.staff.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, designation: true },
    }),
    prisma.service.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { slug: true, title: true },
    }),
    prisma.solution.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true },
    }),
  ]);
  return {
    staff,
    services: [
      {
        group: "Services",
        options: services.map((s) => ({ slug: s.slug, name: s.title })),
      },
      {
        group: "Solutions",
        options: solutions.map((s) => ({ slug: s.slug, name: s.name })),
      },
    ].filter((g) => g.options.length),
  };
}

/** A blank request (for a customer, if given), or an existing one to edit. */
export async function leadFormValues(params: {
  id?: string;
  customer?: string;
}): Promise<LeadFormValues | null> {
  const me = await requireStaff();
  if (params.id) {
    if (!UUID.test(params.id)) return null;
    const l = await prisma.quoteRequest.findUnique({
      where: { id: params.id },
      include: {
        items: { orderBy: { id: "asc" }, include: shownItemSelect },
        customer: { select: { id: true, name: true, company: true } },
      },
    });
    if (!l) return null;
    return {
      id: l.id,
      reference: l.reference,
      source: l.source,
      sourceDetail: l.sourceDetail ?? "",
      assignedToId: l.assignedToId,
      customer: l.customer
        ? {
            id: l.customer.id,
            label: l.customer.company || l.customer.name,
          }
        : null,
      name: l.name,
      company: l.company ?? "",
      phone: formatPhone(l.phone),
      email: l.email ?? "",
      city: l.city ?? "",
      preferredContact: l.preferredContact,
      items: l.items.map((i) => ({
        key: key(),
        productId: i.productId,
        name: shownItem(i),
        quantity: i.quantity,
      })),
      service: l.service ?? "",
      categorySlug: l.categorySlug ?? "",
      needsCalibration: l.needsCalibration,
      message: l.message ?? "",
    };
  }
  const c =
    params.customer && UUID.test(params.customer)
      ? await prisma.customer.findUnique({
          where: { id: params.customer },
          select: {
            id: true,
            name: true,
            company: true,
            phone: true,
            email: true,
            city: true,
          },
        })
      : null;
  return {
    id: null,
    reference: null,
    source: "PHONE",
    sourceDetail: "",
    assignedToId: me.id,
    customer: c ? { id: c.id, label: c.company || c.name } : null,
    name: c?.name ?? "",
    company: c?.company ?? "",
    phone: c ? formatPhone(c.phone) : "",
    email: c?.email ?? "",
    city: c?.city ?? "",
    preferredContact: "WHATSAPP",
    items: [{ key: key(), productId: null, name: "", quantity: 1 }],
    service: "",
    categorySlug: "",
    needsCalibration: false,
    message: "",
  };
}

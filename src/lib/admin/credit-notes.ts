// src/lib/admin/credit-notes.ts
// Reads for the credit note pages. Every function checks the session itself.
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { shownName } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import { dayOf, dhakaToday } from "@/lib/quotations/dates";
import type { Prisma } from "../../../generated/prisma/client";
import type { PartyKind } from "../../../generated/prisma/enums";
import { creditSource, customerAdvances } from "./credit-source";
import { PAGE_SIZE } from "./queries";
import { activeForm } from "./vat";

const UUID = /^[0-9a-f-]{36}$/i;

export const partyKinds = ["CUSTOMER", "SUPPLIER"] as const;

const nameOf = (c: { name: string; company: string | null }) =>
  c.company || c.name;
const readPage = (page?: string) =>
  Math.max(1, Math.min(1000, Number.parseInt(page ?? "1", 10) || 1));

/** The line a credit is for tells the brand and model. */
const creditedSelect = {
  invoiceItem: { select: { brand: true, model: true } },
  purchaseItem: { select: { brand: true, model: true } },
} as const;
type Told = { brand: string | null; model: string | null } | null;
const credited = <T extends { name: string }>({
  invoiceItem,
  purchaseItem,
  ...i
}: T & { invoiceItem: Told; purchaseItem: Told }) => {
  const line = invoiceItem ?? purchaseItem;
  return { ...i, name: shownName(i.name, line?.brand, line?.model) };
};

/** Its invoice has a Mushak 6.3, so it needs a Mushak 6.7, and there's none yet. */
const vatNeeded = {
  kind: "CUSTOMER",
  invoice: { is: { vatForms: { some: activeForm } } },
  vatForms: { none: activeForm },
} satisfies Prisma.CreditNoteWhereInput;

/** The figures above the credit notes list. What they add up to is for admins only. */
export async function getCreditFigures() {
  const staff = await requireStaff();
  await io();
  const today = dhakaToday();
  const [year, needed] = await Promise.all([
    prisma.creditNote.findMany({
      where: {
        date: { gte: new Date(`${today.slice(0, 4)}-01-01T00:00:00Z`) },
      },
      select: {
        kind: true,
        date: true,
        total: true,
        purchase: { select: { exchangeRate: true } },
      },
    }),
    prisma.creditNote.count({ where: vatNeeded }),
  ]);
  const figure = (kind: PartyKind) => {
    const list = year.filter((c) => c.kind === kind);
    return {
      count: list.length,
      /** Null for staff. */
      taka:
        staff.role === "ADMIN"
          ? Math.round(
              list.reduce(
                (n, c) =>
                  n + Number(c.total) * Number(c.purchase?.exchangeRate ?? 1),
                0,
              ),
            )
          : null,
    };
  };
  return {
    staff,
    customers: figure("CUSTOMER"),
    suppliers: figure("SUPPLIER"),
    thisMonth: year.filter(
      (c) => dayOf(c.date).slice(0, 7) === today.slice(0, 7),
    ).length,
    vatNeeded: needed,
  };
}

export async function listCreditNotes(params: {
  q?: string;
  page?: string;
  status?: string;
  /** "needed": only those waiting for their Mushak 6.7. */
  vat?: string;
}) {
  await requireStaff();
  const page = readPage(params.page);
  const kind = partyKinds.find((k) => k === params.status);
  const term = params.q?.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  const vat = params.vat === "needed";
  const where: Prisma.CreditNoteWhereInput = {
    ...(vat ? { AND: [vatNeeded] } : {}),
    ...(kind ? { kind } : {}),
    ...(term
      ? {
          OR: [
            { number: like },
            { reference: like },
            { reason: like },
            { invoice: { OR: [{ number: like }, { name: like }] } },
            { invoice: { company: like } },
            { purchase: { number: like } },
            { purchase: { supplier: { name: like } } },
            { items: { some: { OR: [{ name: like }, { serials: like }] } } },
          ],
        }
      : {}),
  };
  const [rows, total, counts, advances] = await Promise.all([
    prisma.creditNote.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        kind: true,
        date: true,
        reason: true,
        currency: true,
        total: true,
        items: {
          orderBy: { position: "asc" },
          take: 2,
          select: { name: true, quantity: true, ...creditedSelect },
        },
        _count: { select: { items: true, vatForms: { where: activeForm } } },
        invoice: {
          select: {
            number: true,
            customer: {
              select: { id: true, name: true, company: true, phone: true },
            },
            _count: { select: { vatForms: { where: activeForm } } },
          },
        },
        purchase: {
          select: {
            number: true,
            supplier: { select: { id: true, name: true, phone: true } },
          },
        },
      },
    }),
    prisma.creditNote.count({ where }),
    prisma.creditNote.groupBy({ by: ["kind"], _count: true }),
    customerAdvances(),
  ]);
  const holding = new Set(advances.map((a) => a.customerId));
  return {
    rows: rows.map(({ invoice, purchase, ...r }) => ({
      ...r,
      items: r.items.map(credited),
      total: Number(r.total),
      party: invoice
        ? nameOf(invoice.customer)
        : (purchase?.supplier.name ?? ""),
      partyId: invoice?.customer.id ?? purchase?.supplier.id ?? "",
      /** The person, when the party is a company. */
      contact: invoice?.customer.company ? invoice.customer.name : null,
      phone: invoice?.customer.phone ?? purchase?.supplier.phone ?? null,
      vatNeeded: Boolean(invoice?._count.vatForms && !r._count.vatForms),
      /** The customer has money with us that can be paid back. */
      advance: invoice ? holding.has(invoice.customer.id) : false,
      against: invoice?.number ?? purchase?.number ?? "",
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    kind,
    vat,
    counts: Object.fromEntries(
      counts.map((c) => [c.kind, c._count]),
    ) as Partial<Record<PartyKind, number>>,
  };
}

export async function getCreditNote(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const n = await prisma.creditNote.findUnique({
    where: { id },
    include: {
      createdBy: { select: { name: true } },
      items: { orderBy: { position: "asc" }, include: creditedSelect },
      stockChanges: {
        select: { id: true, productId: true, quantity: true },
      },
      invoice: {
        select: {
          id: true,
          number: true,
          customer: {
            select: { id: true, name: true, company: true, phone: true },
          },
        },
      },
      purchase: {
        select: {
          id: true,
          number: true,
          supplier: { select: { id: true, name: true, phone: true } },
        },
      },
    },
  });
  if (!n) return null;
  const source = n.invoice ?? n.purchase;
  const party = n.invoice
    ? {
        id: n.invoice.customer.id,
        name: nameOf(n.invoice.customer),
        contact: n.invoice.customer.company ? n.invoice.customer.name : null,
        phone: n.invoice.customer.phone,
      }
    : n.purchase && { ...n.purchase.supplier, contact: null };
  if (!source || !party) return null;
  return {
    id: n.id,
    number: n.number,
    kind: n.kind,
    date: dayOf(n.date),
    reason: n.reason,
    reference: n.reference,
    notes: n.notes,
    currency: n.currency,
    net: Number(n.net),
    vat: Number(n.vatAmount),
    ait: Number(n.aitAmount),
    total: Number(n.total),
    createdAt: n.createdAt,
    createdBy: n.createdBy?.name ?? null,
    items: n.items
      .map(credited)
      .map((i) => ({ ...i, amount: Number(i.amount) })),
    moved: n.stockChanges.reduce((m, c) => m + Math.abs(c.quantity), 0),
    source: { id: source.id, number: source.number },
    party,
  };
}

/** What the new credit note form starts from. */
export async function creditFormSource(from: {
  invoice?: string;
  purchase?: string;
}) {
  await requireStaff();
  return from.invoice
    ? creditSource("CUSTOMER", from.invoice)
    : from.purchase
      ? creditSource("SUPPLIER", from.purchase)
      : null;
}

/** Invoices and purchases that can be credited, newest first, to pick from. */
export async function creditable(kind: PartyKind, q?: string) {
  await requireStaff();
  const term = q?.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  if (kind === "CUSTOMER") {
    const rows = await prisma.invoice.findMany({
      where: {
        status: { in: ["SENT", "PARTIALLY_PAID", "PAID"] },
        credited: { lt: prisma.invoice.fields.total },
        ...(term
          ? { OR: [{ number: like }, { name: like }, { company: like }] }
          : {}),
      },
      orderBy: [{ invoiceDate: "desc" }, { number: "desc" }],
      take: 20,
      select: {
        id: true,
        number: true,
        invoiceDate: true,
        total: true,
        name: true,
        company: true,
      },
    });
    return rows.map((r) => ({
      id: r.id,
      number: r.number,
      day: dayOf(r.invoiceDate),
      party: nameOf(r),
      total: r.total,
      currency: "BDT",
    }));
  }
  const rows = await prisma.purchase.findMany({
    where: {
      status: "RECEIVED",
      credited: { lt: prisma.purchase.fields.total },
      ...(term
        ? {
            OR: [
              { number: like },
              { billNumber: like },
              { supplier: { name: like } },
            ],
          }
        : {}),
    },
    orderBy: [{ orderDate: "desc" }, { number: "desc" }],
    take: 20,
    select: {
      id: true,
      number: true,
      orderDate: true,
      total: true,
      currency: true,
      supplier: { select: { name: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    day: dayOf(r.orderDate),
    party: r.supplier.name,
    total: Number(r.total),
    currency: r.currency,
  }));
}

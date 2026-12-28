// src/lib/admin/quotations.ts
// Reads for the quotation pages. Every function checks the session itself.
import "server-only";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { formatPhone } from "@/lib/admin/format";
import { requireStaff } from "@/lib/auth/session";
import { shownGear, shownName, shownProduct } from "@/lib/catalog/naming";
import { poSelect } from "@/lib/customer-po/po";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import {
  contactLabel,
  contactSelect,
  contactsOf,
} from "@/lib/quotations/contacts";
import { addDays, dayOf, dhakaToday } from "@/lib/quotations/dates";
import {
  productLineFields,
  productLineSelect,
  productOnLine,
  type QuotationFormValues,
  type QuotationLineInput,
  type QuoteChoices,
} from "@/lib/quotations/form";
import { DEFAULT_ORIGIN } from "@/lib/quotations/text";
import { equipmentName } from "@/lib/repairs/repairs";
import { getSalesSettings, type SalesSettings } from "@/lib/settings";
import { SOON } from "@/lib/todo/todo";
import type { Prisma } from "../../../generated/prisma/client";
import {
  type QuotationStage,
  quotationEditable,
  quotationStage,
  quotationStages,
} from "./labels";
import { PAGE_SIZE } from "./queries";
import { repairLineSelect, repairsToQuote } from "./repairs";
import { DEFAULT_REMINDER_DAYS } from "./todo";

/** The quotations at a stage: the same split as quotationStage(). */
function atStage(stage: QuotationStage): Prisma.QuotationWhereInput {
  if (stage === "ORDERED") return { orderId: { not: null } };
  const today = new Date(`${dhakaToday()}T00:00:00Z`);
  if (stage === "EXPIRED")
    return { orderId: null, status: "SENT", validUntil: { lt: today } };
  return {
    orderId: null,
    status: stage,
    ...(stage === "SENT" ? { validUntil: { gte: today } } : {}),
  };
}

/** Days of quotations the success rate looks back on. */
export const QUOTATION_RESULT_DAYS = 90;

/** The figures above the list. What the quotations add up to is for admins only. */
export async function getQuotationFigures() {
  const staff = await requireStaff();
  await io();
  const today = dhakaToday();
  const date = (day: string) => new Date(`${day}T00:00:00Z`);
  const [settings, open, thisMonth, results] = await Promise.all([
    prisma.siteSettings.findUnique({
      where: { id: 1 },
      select: { reminderDays: true },
    }),
    prisma.quotation.findMany({
      where: {
        orderId: null,
        status: { in: ["DRAFT", "SENT", "ACCEPTED"] },
      },
      select: { status: true, validUntil: true, orderId: true, total: true },
    }),
    prisma.quotation.count({
      where: { quoteDate: { gte: date(`${today.slice(0, 7)}-01`) } },
    }),
    prisma.quotation.groupBy({
      by: ["status"],
      where: {
        status: { in: ["ACCEPTED", "INVOICED", "DECLINED"] },
        quoteDate: { gte: date(addDays(today, -QUOTATION_RESULT_DAYS)) },
      },
      _count: true,
    }),
  ]);
  const at = (stage: QuotationStage) => {
    const list = open.filter((q) => quotationStage(q) === stage);
    return {
      count: list.length,
      /** Null for staff. */
      taka:
        staff.role === "ADMIN" ? list.reduce((n, q) => n + q.total, 0) : null,
    };
  };
  const lost = results.find((r) => r.status === "DECLINED")?._count ?? 0;
  const won = results.reduce((n, r) => n + r._count, 0) - lost;
  return {
    staff,
    /** Days without an answer before one needs chasing (Settings). */
    days: settings?.reminderDays ?? DEFAULT_REMINDER_DAYS,
    draft: at("DRAFT").count,
    waiting: at("SENT"),
    accepted: at("ACCEPTED"),
    /** Waiting ones whose last valid day is near. */
    expiring: open.filter(
      (q) =>
        quotationStage(q) === "SENT" &&
        dayOf(q.validUntil) <= addDays(today, SOON),
    ).length,
    thisMonth,
    won,
    lost,
    /** Of those answered, in percent. */
    rate: won + lost ? (won / (won + lost)) * 100 : null,
  };
}

export async function listQuotations(params: {
  status?: string;
  q?: string;
  page?: string;
}) {
  await requireStaff();
  const status = quotationStages.find((s) => s === params.status);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const term = params.q?.trim().slice(0, 100);
  const phone = term ? normalisePhone(term) : null;
  const where: Prisma.QuotationWhereInput = {
    ...(status ? atStage(status) : {}),
    ...(term
      ? {
          OR: [
            { number: { contains: term.toUpperCase() } },
            {
              customerPo: { number: { contains: term, mode: "insensitive" } },
            },
            { name: { contains: term, mode: "insensitive" } },
            { company: { contains: term, mode: "insensitive" } },
            { phone: phone ?? { contains: term.replace(/\D/g, "") || term } },
            {
              items: {
                some: { name: { contains: term, mode: "insensitive" } },
              },
            },
          ],
        }
      : {}),
  };

  const [rows, total, counts, ordered, expired] = await Promise.all([
    prisma.quotation.findMany({
      where,
      orderBy: [{ quoteDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        status: true,
        name: true,
        company: true,
        phone: true,
        total: true,
        quoteDate: true,
        validUntil: true,
        sentAt: true,
        viewedAt: true,
        acceptedAt: true,
        orderId: true,
        invoices: {
          where: { status: { not: "VOID" } },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { id: true },
        },
        createdBy: { select: { name: true } },
        items: {
          orderBy: { position: "asc" },
          take: 2,
          select: { name: true, brand: true, model: true, quantity: true },
        },
        _count: { select: { items: true } },
      },
    }),
    prisma.quotation.count({ where }),
    prisma.quotation.groupBy({
      by: ["status"],
      where: { orderId: null },
      _count: true,
    }),
    prisma.quotation.count({ where: atStage("ORDERED") }),
    prisma.quotation.count({ where: atStage("EXPIRED") }),
  ]);
  const saved = await prisma.reminder.findMany({
    where: { kind: "QUOTATION", subjectId: { in: rows.map((r) => r.id) } },
    select: { subjectId: true, remindAt: true, note: true },
  });
  const reminders = new Map(saved.map((r) => [r.subjectId, r]));
  const count: Partial<Record<QuotationStage, number>> = {
    ...Object.fromEntries(counts.map((c) => [c.status, c._count])),
    ORDERED: ordered,
    EXPIRED: expired,
  };
  count.SENT = (count.SENT ?? 0) - expired;

  return {
    rows: rows.map((r) => ({ ...r, reminder: reminders.get(r.id) ?? null })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    counts: count,
  };
}

export async function getQuotation(id: string) {
  await requireStaff();
  return prisma.quotation.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: { product: { select: { slug: true } } },
      },
      customer: { select: { id: true, name: true, company: true } },
      quoteRequest: { select: { id: true, reference: true, status: true } },
      order: { select: { id: true, number: true, status: true } },
      customerPo: poSelect,
      createdBy: { select: { name: true } },
      signedBy: { select: { name: true } },
      repairJobs: { orderBy: { number: "asc" }, select: repairLineSelect },
      invoices: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          number: true,
          status: true,
          dueDate: true,
          total: true,
          amountPaid: true,
        },
      },
    },
  });
}

/** Staff who can sign a quotation (active accounts), for the editor's "Signed by" list. */
export async function quotationSigners() {
  await requireStaff();
  return prisma.staff.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, designation: true },
  });
}

export const emptyLine = (): QuotationLineInput => ({
  key: randomUUID(),
  productId: null,
  name: "",
  imageUrl: "",
  highlights: "",
  inTheBox: "",
  model: "",
  brand: "",
  origin: "",
  details: "",
  unit: "",
  quantity: 1,
  unitPrice: 0,
  taxable: true,
  listPrice: null,
  stored: null,
});

export const choicesFrom = (sales: SalesSettings): QuoteChoices => ({
  delivery: sales.quoteChoices.delivery.options,
  warranty: sales.quoteChoices.warranty.options,
  payment: sales.quoteChoices.payment.options,
  terms: sales.paymentTerms,
});

/** A new quotation's starting values: from a quote request, repair, customer, or blank. */
export async function newQuotationValues(from: {
  lead?: string;
  customer?: string;
  repair?: string;
  product?: string;
}): Promise<QuotationFormValues> {
  const staff = await requireStaff();
  const sales = await getSalesSettings();
  const base: QuotationFormValues = {
    id: null,
    number: null,
    status: null,
    quoteRequestId: null,
    requestRef: null,
    customer: null,
    name: "",
    company: "",
    phone: "",
    email: "",
    address: "",
    attention: "",
    contacts: [],
    subject: "",
    reference: "",
    quoteDate: dhakaToday(),
    lines: [emptyLine()],
    discount: 0,
    discountPercent: null,
    deliveryFee: 0,
    adjustment: 0,
    adjustmentLabel: "",
    vatPercent: sales.quoteVatPercent,
    aitPercent: sales.quoteAitPercent,
    validUntil: addDays(dhakaToday(), sales.quoteValidDays),
    deliveryTime: sales.quoteChoices.delivery.preset,
    warranty: sales.quoteChoices.warranty.preset,
    paymentTerms: sales.quoteChoices.payment.preset,
    notes: sales.quoteNotes,
    terms: sales.quoteTerms,
    signedById: staff.id,
    choices: choicesFrom(sales),
  };

  const UUID = /^[0-9a-f-]{36}$/i;
  if (from.lead && UUID.test(from.lead)) {
    const lead = await prisma.quoteRequest.findUnique({
      where: { id: from.lead },
      include: {
        customer: { select: { ...contactSelect, id: true } },
        items: {
          orderBy: { id: "asc" },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                price: true,
                ...productLineSelect,
              },
            },
          },
        },
      },
    });
    if (lead) {
      const calibration = lead.needsCalibration
        ? [
            {
              ...emptyLine(),
              name: "Calibration certificate",
              quantity: Math.max(
                1,
                lead.items.reduce((n, i) => n + i.quantity, 0),
              ),
            },
          ]
        : [];
      const lines = lead.items.map((i) => ({
        ...emptyLine(),
        productId: i.product?.id ?? null,
        name: i.product ? shownProduct(i.product) : i.productName,
        ...(i.product ? productLineFields(i.product) : {}),
        quantity: i.quantity,
        unitPrice: i.product?.price ?? 0,
        ...productOnLine(i.product),
      }));
      return {
        ...base,
        quoteRequestId: lead.id,
        requestRef: lead.reference,
        name: lead.name,
        company: lead.company ?? "",
        phone: formatPhone(lead.phone),
        email: lead.email ?? "",
        address: lead.customer?.address ?? lead.city ?? "",
        attention: lead.company ? lead.name : "",
        contacts: lead.customer ? contactsOf(lead.customer) : [],
        customer: lead.customer
          ? {
              id: lead.customer.id,
              label: lead.customer.company || lead.customer.name,
            }
          : null,
        lines:
          lines.length || calibration.length
            ? [...lines, ...calibration]
            : [emptyLine()],
      };
    }
  }

  const repairs = from.repair ? await repairsToQuote(from.repair) : [];
  if (repairs.length) {
    const [r] = repairs;
    return {
      ...base,
      repairs: repairs.map(({ id, number }) => ({ id, number })),
      name: r.name,
      company: r.company ?? "",
      phone: formatPhone(r.phone),
      email: r.customer?.email ?? "",
      address: r.address ?? "",
      attention: r.company ? r.name : "",
      customer: r.customer
        ? { id: r.customer.id, label: r.customer.company || r.customer.name }
        : null,
      subject:
        repairs.length > 1
          ? `Repair of ${repairs.length} items`
          : `Repair of ${equipmentName(r)}`.slice(0, 200),
      lines: repairs.map((j) => ({
        ...emptyLine(),
        name: `Repair of ${shownGear(j).productName}`.slice(0, 200),
        brand: j.brand ?? "",
        model: j.model ?? "",
        origin: DEFAULT_ORIGIN,
        details: [
          j.serial && `Serial No: ${j.serial}`,
          `Repair job: ${j.number}`,
          j.findings,
        ]
          .filter(Boolean)
          .join("\n"),
      })),
    };
  }

  if (from.product && UUID.test(from.product)) {
    const p = await prisma.product.findUnique({
      where: { id: from.product },
      select: { id: true, name: true, price: true, ...productLineSelect },
    });
    if (p)
      return {
        ...base,
        lines: [
          {
            ...emptyLine(),
            productId: p.id,
            name: shownProduct(p),
            ...productLineFields(p),
            unitPrice: p.price ?? 0,
            ...productOnLine(p),
          },
        ],
      };
  }

  if (from.customer && UUID.test(from.customer)) {
    const c = await prisma.customer.findUnique({
      where: { id: from.customer },
      select: {
        ...contactSelect,
        id: true,
        city: true,
      },
    });
    if (c) {
      const contacts = contactsOf(c);
      return {
        ...base,
        name: c.name,
        company: c.company ?? "",
        phone: formatPhone(c.phone),
        email: c.email ?? "",
        address: c.address ?? c.city ?? "",
        attention: c.company ? contactLabel(contacts[0]) : "",
        contacts,
        customer: { id: c.id, label: c.company || c.name },
      };
    }
  }
  return base;
}

/** An existing quotation in the editor's shape (drafts and sent ones only). */
export async function quotationValues(
  id: string,
): Promise<QuotationFormValues | null> {
  await requireStaff();
  const q = await prisma.quotation.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: { product: { select: { price: true, ...productLineSelect } } },
      },
      quoteRequest: { select: { reference: true } },
      customer: { select: { ...contactSelect, id: true } },
      _count: {
        select: { invoices: { where: { status: { not: "VOID" } } } },
      },
    },
  });
  if (!q) return null;
  if (!quotationEditable(q)) return null;
  return {
    id: q.id,
    number: q.number,
    // An accepted one goes back to "sent" when it's changed
    status: q.status === "DRAFT" ? "DRAFT" : "SENT",
    quoteRequestId: q.quoteRequestId,
    requestRef: q.quoteRequest?.reference ?? null,
    name: q.name,
    company: q.company ?? "",
    phone: formatPhone(q.phone),
    email: q.email ?? "",
    address: q.address ?? "",
    attention: q.attention ?? "",
    contacts: q.customer ? contactsOf(q.customer) : [],
    customer: q.customer
      ? { id: q.customer.id, label: q.customer.company || q.customer.name }
      : null,
    subject: q.subject ?? "",
    reference: q.reference ?? "",
    quoteDate: dayOf(q.quoteDate),
    lines: q.items.map((i) => {
      const line: QuotationLineInput = {
        key: i.id,
        productId: i.productId,
        name: shownName(i.name, i.brand, i.model),
        imageUrl: i.imageUrl ?? "",
        highlights: i.highlights ?? "",
        inTheBox: i.inTheBox ?? "",
        model: i.model ?? "",
        brand: i.brand ?? "",
        origin: i.origin ?? "",
        details: i.details ?? "",
        unit: i.unit ?? "",
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        taxable: i.taxable,
        ...productOnLine(i.product),
      };
      // Lines saved before product details were copied onto quotations: fill them now
      const empty =
        !line.imageUrl &&
        !line.highlights &&
        !line.inTheBox &&
        !line.model &&
        !line.brand &&
        !line.origin;
      return empty && i.product
        ? { ...line, ...productLineFields(i.product) }
        : line;
    }),
    discount: q.discount,
    discountPercent: q.discountPercent,
    deliveryFee: q.deliveryFee,
    adjustment: q.adjustment,
    adjustmentLabel: q.adjustmentLabel ?? "",
    vatPercent: q.vatPercent,
    aitPercent: q.aitPercent,
    validUntil: dayOf(q.validUntil),
    deliveryTime: q.deliveryTime ?? "",
    warranty: q.warranty ?? "",
    paymentTerms: q.paymentTerms ?? "",
    notes: q.notes ?? "",
    terms: q.terms ?? "",
    // Older quotations without a signer: whoever made it
    signedById: q.signedById ?? q.createdById,
    choices: choicesFrom(await getSalesSettings()),
  };
}

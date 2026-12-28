// src/lib/admin/invoices.ts
// Reads for the invoice pages: the list with its receivables summary, and the editor's
// starting values (blank, from a quotation, an order or a customer). Every function checks
// the session itself.
import "server-only";
import { io } from "next/cache";
import { formatPhone } from "@/lib/admin/format";
import { requireStaff } from "@/lib/auth/session";
import { shownItem, shownName } from "@/lib/catalog/naming";
import { normalisePhone } from "@/lib/forms/fields";
import { dueDateFor, invoiceDue } from "@/lib/invoices/terms";
import { prisma } from "@/lib/prisma";
import {
  contactLabel,
  contactSelect,
  contactsOf,
} from "@/lib/quotations/contacts";
import { addDays, dayOf, dhakaToday } from "@/lib/quotations/dates";
import {
  type ProductOnLine,
  productLineFields,
  productLineSelect,
  productOnLine,
  productOnLineSelect,
  type QuotationFormValues,
  type QuotationLineInput,
} from "@/lib/quotations/form";
import { getSalesSettings } from "@/lib/settings";
import type { Prisma } from "../../../generated/prisma/client";
import type { InvoiceStatus } from "../../../generated/prisma/enums";
import { type InvoiceState, invoiceDues, invoiceStatuses } from "./labels";
import { PAGE_SIZE } from "./queries";
import { choicesFrom, emptyLine } from "./quotations";

const day = (d: string) => new Date(`${d}T00:00:00Z`);
const UUID = /^[0-9a-f-]{36}$/i;

/** Unpaid and sent: what customers owe. */
const openWhere = {
  status: { in: ["SENT", "PARTIALLY_PAID"] },
} satisfies Prisma.InvoiceWhereInput;

/** The figures above the invoices list. What they add up to is for admins only. */
export async function getInvoiceFigures() {
  const staff = await requireStaff();
  await io();
  const today = dhakaToday();
  const in30 = addDays(today, 30);
  const [rows, thisMonth] = await Promise.all([
    prisma.invoice.findMany({
      where: { status: { in: ["DRAFT", "SENT", "PARTIALLY_PAID"] } },
      orderBy: { dueDate: "asc" },
      select: {
        status: true,
        dueDate: true,
        total: true,
        credited: true,
        amountPaid: true,
      },
    }),
    prisma.invoice.count({
      where: { invoiceDate: { gte: day(`${today.slice(0, 7)}-01`) } },
    }),
  ]);
  const figure = (list: typeof rows) => ({
    count: list.length,
    /** Still owed; null for staff. */
    taka:
      staff.role === "ADMIN"
        ? list.reduce((n, i) => n + invoiceDue(i), 0)
        : null,
  });
  const open = rows.filter((i) => i.status !== "DRAFT");
  const overdue = open.filter((i) => dayOf(i.dueDate) < today);
  const due30 = open.filter(
    (i) => dayOf(i.dueDate) >= today && dayOf(i.dueDate) <= in30,
  );
  return {
    staff,
    open: figure(open),
    overdue: figure(overdue),
    /** The day the longest overdue one was due. */
    oldest: overdue.length ? dayOf(overdue[0].dueDate) : null,
    due30: figure(due30),
    dueToday: due30.filter((i) => dayOf(i.dueDate) === today).length,
    later: open.length - overdue.length - due30.length,
    draft: figure(rows.filter((i) => i.status === "DRAFT")),
    thisMonth,
  };
}

export async function listInvoices(params: {
  status?: string;
  /** Unpaid ones falling due within this many days. */
  due?: string;
  q?: string;
  page?: string;
  customer?: string;
}) {
  await requireStaff();
  const status = [...invoiceStatuses, "OVERDUE"].find(
    (s) => s === params.status,
  ) as InvoiceState | undefined;
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const term = params.q?.trim().slice(0, 100);
  const phone = term ? normalisePhone(term) : null;
  const today = day(dhakaToday());
  const statusWhere: Prisma.InvoiceWhereInput =
    status === "OVERDUE"
      ? { ...openWhere, dueDate: { lt: today } }
      : status
        ? { status: status as InvoiceStatus }
        : {};
  const due = invoiceDues.find((d) => d === params.due);
  const where: Prisma.InvoiceWhereInput = {
    ...statusWhere,
    ...(due
      ? {
          AND: [
            {
              ...openWhere,
              dueDate: {
                gte: today,
                lte: day(addDays(dhakaToday(), Number(due))),
              },
            },
          ],
        }
      : {}),
    ...(params.customer && UUID.test(params.customer)
      ? { customerId: params.customer }
      : {}),
    ...(term
      ? {
          OR: [
            { number: { contains: term.toUpperCase() } },
            { orderNumber: { contains: term, mode: "insensitive" } },
            {
              quotation: {
                customerPo: { number: { contains: term, mode: "insensitive" } },
              },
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

  const [rows, total, counts, overdueCount] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: [{ invoiceDate: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        status: true,
        invoiceDate: true,
        dueDate: true,
        orderNumber: true,
        name: true,
        company: true,
        phone: true,
        total: true,
        credited: true,
        amountPaid: true,
        items: {
          orderBy: { position: "asc" },
          take: 2,
          select: { name: true, brand: true, model: true, quantity: true },
        },
        _count: { select: { items: true } },
      },
    }),
    prisma.invoice.count({ where }),
    prisma.invoice.groupBy({ by: ["status"], _count: true }),
    prisma.invoice.count({ where: { ...openWhere, dueDate: { lt: today } } }),
  ]);
  const saved = await prisma.reminder.findMany({
    where: { kind: "INVOICE", subjectId: { in: rows.map((r) => r.id) } },
    select: { subjectId: true, remindAt: true, note: true },
  });
  const reminders = new Map(saved.map((r) => [r.subjectId, r]));

  return {
    due,
    rows: rows.map((r) => ({ ...r, reminder: reminders.get(r.id) ?? null })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    counts: {
      ...Object.fromEntries(counts.map((c) => [c.status, c._count])),
      OVERDUE: overdueCount,
    } as Partial<Record<InvoiceState, number>>,
  };
}

/* ------------------------------------------------------------- the editor */

type LineSource = {
  productId: string | null;
  name: string;
  imageUrl: string | null;
  highlights: string | null;
  inTheBox: string | null;
  model: string | null;
  brand: string | null;
  origin: string | null;
  details: string | null;
  unit: string | null;
  quantity: number;
  unitPrice: number;
  taxable: boolean;
  product: ProductOnLine | null;
};

const toLine = (i: LineSource & { id?: string }): QuotationLineInput => ({
  ...emptyLine(),
  ...(i.id ? { key: i.id } : {}),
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
});

/** A new invoice's starting values: from a quotation, an order, a customer, or blank. */
export async function newInvoiceValues(from: {
  quotation?: string;
  order?: string;
  customer?: string;
}): Promise<QuotationFormValues> {
  const staff = await requireStaff();
  const sales = await getSalesSettings();
  const today = dhakaToday();
  const invoiceFields = (termDays: number) => ({
    invoiceDate: today,
    termDays,
    dueDate: dueDateFor(today, termDays),
    orderNumber: "",
    quotationId: null,
    orderId: null,
    amountPaid: 0,
  });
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
    quoteDate: today,
    lines: [emptyLine()],
    discount: 0,
    discountPercent: null,
    deliveryFee: 0,
    adjustment: 0,
    adjustmentLabel: "",
    vatPercent: sales.quoteVatPercent,
    aitPercent: sales.quoteAitPercent,
    validUntil: today,
    deliveryTime: "",
    warranty: "",
    paymentTerms: "",
    notes: sales.invoiceNotes,
    terms: sales.invoiceTerms,
    signedById: staff.id,
    choices: choicesFrom(sales),
    invoice: invoiceFields(sales.invoiceTermDays),
  };
  const baseInvoice = invoiceFields(sales.invoiceTermDays);
  const customerSelect = {
    ...contactSelect,
    id: true,
    paymentTermDays: true,
  } as const;
  const forCustomer = (
    c: {
      id: string;
      name: string;
      company: string | null;
      paymentTermDays: number;
    } & Parameters<typeof contactsOf>[0],
  ) => ({
    customer: { id: c.id, label: c.company || c.name },
    contacts: contactsOf(c),
    invoice: invoiceFields(c.paymentTermDays || sales.invoiceTermDays),
  });

  // From a quotation (also when an order came from one): same lines, money and terms
  const orderRow =
    from.order && UUID.test(from.order)
      ? await prisma.order.findUnique({
          where: { id: from.order },
          include: {
            quotation: { select: { id: true } },
            customer: { select: customerSelect },
            items: {
              include: {
                product: {
                  select: { id: true, price: true, ...productLineSelect },
                },
              },
            },
          },
        })
      : null;
  const quotationId =
    from.quotation && UUID.test(from.quotation)
      ? from.quotation
      : orderRow?.quotation?.id;

  if (quotationId) {
    const q = await prisma.quotation.findUnique({
      where: { id: quotationId },
      include: {
        items: {
          orderBy: { position: "asc" },
          include: { product: { select: productOnLineSelect } },
        },
        customer: { select: customerSelect },
      },
    });
    if (q) {
      const who = q.customer ? forCustomer(q.customer) : null;
      return {
        ...base,
        ...who,
        name: q.name,
        company: q.company ?? "",
        phone: formatPhone(q.phone),
        email: q.email ?? "",
        address: q.address ?? "",
        attention: q.attention ?? "",
        subject: q.subject ?? "",
        lines: q.items.map(toLine),
        discount: q.discount,
        discountPercent: q.discountPercent,
        deliveryFee: q.deliveryFee,
        adjustment: q.adjustment,
        adjustmentLabel: q.adjustmentLabel ?? "",
        vatPercent: q.vatPercent,
        aitPercent: q.aitPercent,
        // The invoice's own terms; the quotation's only when Settings has none
        terms: base.terms.trim() ? base.terms : (q.terms ?? ""),
        signedById: q.signedById ?? base.signedById,
        invoice: {
          ...(who?.invoice ?? baseInvoice),
          orderNumber: q.number,
          quotationId: q.id,
          orderId: orderRow?.id ?? q.orderId ?? null,
        },
      };
    }
  }

  if (orderRow) {
    const o = orderRow;
    const who = o.customer ? forCustomer(o.customer) : null;
    return {
      ...base,
      ...who,
      name: o.name,
      company: o.company ?? "",
      phone: formatPhone(o.phone),
      email: o.email ?? "",
      address: [o.address, o.area, o.district].filter(Boolean).join("\n"),
      attention: o.company ? o.name : "",
      lines: o.items.map((i) => ({
        ...emptyLine(),
        productId: i.product?.id ?? null,
        name: shownItem(i),
        ...(i.product ? productLineFields(i.product) : {}),
        unit: "pcs",
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        ...productOnLine(i.product),
      })),
      discount: o.discount,
      deliveryFee: o.deliveryFee,
      adjustment: o.adjustment,
      // Web orders carry no VAT/AIT
      vatPercent: 0,
      aitPercent: 0,
      invoice: {
        ...(who?.invoice ?? baseInvoice),
        orderNumber: o.number,
        orderId: o.id,
      },
    };
  }

  if (from.customer && UUID.test(from.customer)) {
    const c = await prisma.customer.findUnique({
      where: { id: from.customer },
      select: { ...customerSelect, city: true },
    });
    if (c) {
      const who = forCustomer(c);
      return {
        ...base,
        ...who,
        name: c.name,
        company: c.company ?? "",
        phone: formatPhone(c.phone),
        email: c.email ?? "",
        address: c.address ?? c.city ?? "",
        attention: c.company ? contactLabel(who.contacts[0]) : "",
      };
    }
  }
  return base;
}

/** An existing invoice in the editor's shape (not paid in full, not void). */
export async function invoiceValues(
  id: string,
): Promise<QuotationFormValues | null> {
  await requireStaff();
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: { product: { select: productOnLineSelect } },
      },
      customer: { select: { ...contactSelect, id: true } },
    },
  });
  if (!inv) return null;
  if (inv.status === "PAID" || inv.status === "VOID" || inv.credited)
    return null;
  const sales = await getSalesSettings();
  return {
    id: inv.id,
    number: inv.number,
    status: inv.status,
    quoteRequestId: null,
    requestRef: null,
    customer: {
      id: inv.customer.id,
      label: inv.customer.company || inv.customer.name,
    },
    name: inv.name,
    company: inv.company ?? "",
    phone: formatPhone(inv.phone),
    email: inv.email ?? "",
    address: inv.address ?? "",
    attention: inv.attention ?? "",
    contacts: contactsOf(inv.customer),
    subject: inv.subject ?? "",
    reference: "",
    quoteDate: dayOf(inv.invoiceDate),
    lines: inv.items.map(toLine),
    discount: inv.discount,
    discountPercent: inv.discountPercent,
    deliveryFee: inv.deliveryFee,
    adjustment: inv.adjustment,
    adjustmentLabel: inv.adjustmentLabel ?? "",
    vatPercent: inv.vatPercent,
    aitPercent: inv.aitPercent,
    validUntil: dayOf(inv.dueDate),
    deliveryTime: "",
    warranty: "",
    paymentTerms: "",
    notes: inv.notes ?? "",
    terms: inv.terms ?? "",
    signedById: inv.signedById ?? inv.createdById,
    choices: choicesFrom(sales),
    invoice: {
      invoiceDate: dayOf(inv.invoiceDate),
      termDays: inv.paymentTermDays,
      dueDate: dayOf(inv.dueDate),
      orderNumber: inv.orderNumber ?? "",
      quotationId: inv.quotationId,
      orderId: inv.orderId,
      amountPaid: inv.amountPaid,
    },
  };
}

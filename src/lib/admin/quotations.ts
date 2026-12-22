// src/lib/admin/quotations.ts
// Reads for the quotation pages. Every function checks the session itself.
import "server-only";
import { randomUUID } from "node:crypto";
import { formatPhone } from "@/lib/admin/format";
import { requireStaff } from "@/lib/auth/session";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import { addDays, dayOf, dhakaToday } from "@/lib/quotations/dates";
import {
  productLineFields,
  productLineSelect,
  type QuotationFormValues,
  type QuotationLineInput,
  type QuoteChoices,
} from "@/lib/quotations/form";
import { getSalesSettings, type SalesSettings } from "@/lib/settings";
import type { Prisma, QuotationStatus } from "../../../generated/prisma/client";
import { quotationStatuses } from "./labels";
import { PAGE_SIZE } from "./queries";

export async function listQuotations(params: {
  status?: string;
  q?: string;
  page?: string;
}) {
  await requireStaff();
  const status = quotationStatuses.find((s) => s === params.status);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const term = params.q?.trim().slice(0, 100);
  const phone = term ? normalisePhone(term) : null;
  const where: Prisma.QuotationWhereInput = {
    ...(status ? { status } : {}),
    ...(term
      ? {
          OR: [
            { number: { contains: term.toUpperCase() } },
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

  const [rows, total, counts] = await Promise.all([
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
        createdAt: true,
        orderId: true,
        createdBy: { select: { name: true } },
        items: {
          orderBy: { position: "asc" },
          take: 1,
          select: { name: true },
        },
        _count: { select: { items: true } },
      },
    }),
    prisma.quotation.count({ where }),
    prisma.quotation.groupBy({ by: ["status"], _count: true }),
  ]);

  return {
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count]),
    ) as Partial<Record<QuotationStatus, number>>,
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
      createdBy: { select: { name: true } },
      signedBy: { select: { name: true } },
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
});

export const attentionSelect = {
  name: true,
  designation: true,
  company: true,
  address: true,
  contacts: {
    orderBy: { createdAt: "asc" },
    select: { salutation: true, name: true, designation: true },
  },
} as const;

/** "Dr. Rahim Uddin, Lab In-charge": the primary contact first, then contact persons. */
export function attentionOptions(c: {
  name: string;
  designation: string | null;
  company: string | null;
  contacts: {
    salutation: string | null;
    name: string;
    designation: string | null;
  }[];
}): string[] {
  if (!c.company && !c.contacts.length) return [];
  const label = (name: string, designation: string | null) =>
    designation ? `${name}, ${designation}` : name;
  return [
    ...new Set([
      label(c.name, c.designation),
      ...c.contacts.map((p) =>
        label([p.salutation, p.name].filter(Boolean).join(" "), p.designation),
      ),
    ]),
  ];
}

export const choicesFrom = (sales: SalesSettings): QuoteChoices => ({
  delivery: sales.quoteChoices.delivery.options,
  warranty: sales.quoteChoices.warranty.options,
  payment: sales.quoteChoices.payment.options,
});

/** A new quotation's starting values: from a quote request, a customer, or blank. */
export async function newQuotationValues(from: {
  lead?: string;
  customer?: string;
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
    attentionOptions: [],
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
        customer: { select: { ...attentionSelect, id: true } },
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
        name: i.product?.name ?? i.productName,
        ...(i.product ? productLineFields(i.product) : {}),
        quantity: i.quantity,
        unitPrice: i.product?.price ?? 0,
        listPrice: i.product?.price ?? null,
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
        attentionOptions: lead.customer ? attentionOptions(lead.customer) : [],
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

  if (from.customer && UUID.test(from.customer)) {
    const c = await prisma.customer.findUnique({
      where: { id: from.customer },
      select: {
        ...attentionSelect,
        id: true,
        phone: true,
        email: true,
        city: true,
      },
    });
    if (c) {
      const options = attentionOptions(c);
      return {
        ...base,
        name: c.name,
        company: c.company ?? "",
        phone: formatPhone(c.phone),
        email: c.email ?? "",
        address: c.address ?? c.city ?? "",
        attention: c.company ? (options[0] ?? c.name) : "",
        attentionOptions: options,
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
      customer: { select: { ...attentionSelect, id: true } },
    },
  });
  if (!q) return null;
  if (q.status !== "DRAFT" && q.status !== "SENT") return null;
  return {
    id: q.id,
    number: q.number,
    status: q.status,
    quoteRequestId: q.quoteRequestId,
    requestRef: q.quoteRequest?.reference ?? null,
    name: q.name,
    company: q.company ?? "",
    phone: formatPhone(q.phone),
    email: q.email ?? "",
    address: q.address ?? "",
    attention: q.attention ?? "",
    attentionOptions: q.customer ? attentionOptions(q.customer) : [],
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
        name: i.name,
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
        listPrice: i.product?.price ?? null,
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

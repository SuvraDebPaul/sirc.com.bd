// src/lib/admin/quotation-actions.ts
// Back-office changes to quotations. Staff can create, edit, send and convert them; only
// admins delete. Totals are always recalculated here, never trusted from the browser.
// The quote request a quotation answers follows along (Quoted → Won / Lost).
"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { deliveryAreas, districts } from "@/config/commerce";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { shownName, shownProduct } from "@/lib/catalog/naming";
import { linkCustomer } from "@/lib/customers";
import { newReference, optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import { emailOrderStatus, emailQuotation, sendLater } from "@/lib/mail/alerts";
import { mailConfigured } from "@/lib/mail/send";
import { prisma } from "@/lib/prisma";
import { contactSelect, contactsOf } from "@/lib/quotations/contacts";
import { addDays, dhakaToday } from "@/lib/quotations/dates";
import { loadQuotationDoc } from "@/lib/quotations/document";
import {
  productLineFields,
  productLineSelect,
  type QuoteCustomerHit,
  type QuoteProductHit,
} from "@/lib/quotations/form";
import { renderQuotationPdf } from "@/lib/quotations/pdf";
import { getSalesSettings } from "@/lib/settings";
import type { LeadStatus, Prisma } from "../../../generated/prisma/client";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { customerTextSearch } from "./customers";
import {
  activeSigner,
  type DocSaveState,
  dayField,
  docBaseSchema,
  docItems,
  docMoney,
  docTotals,
  parsePayload,
} from "./document-input";
import { formatPhone } from "./format";
import { leadStatusName, quotationEditable } from "./labels";
import { nextDocumentNumber } from "./numbering";
import { type PoData, poNumberTaken, readPoForm } from "./po-input";
import { keepOnProducts } from "./product-keep";
import { productTextWhere } from "./product-search";
import { linkRepairsToQuotation } from "./repairs";
import { inTurn, refuse } from "./turns";

export type QuotationSaveState = DocSaveState;

const idSchema = z.string().uuid();
const saveSchema = docBaseSchema.extend({
  id: z.string().uuid().nullable(),
  quoteRequestId: z.string().uuid().nullable(),
  repairIds: z.array(z.string().uuid()).max(20).default([]),
  reference: optionalText(80),
  quoteDate: dayField("Pick the quotation date"),
  validUntil: dayField("Pick the last valid day"),
  deliveryTime: optionalText(120),
  warranty: optionalText(120),
  paymentTerms: optionalText(160),
});

/** A void invoice doesn't stand in the way of changing the quotation. */
const liveInvoices = { where: { status: { not: "VOID" } } } as const;

const newToken = () => randomBytes(18).toString("base64url");

/** Moves the answered quote request along, unless staff already closed it. */
async function advanceLead(
  quoteRequestId: string | null,
  to: LeadStatus,
  staffId: string,
) {
  if (!quoteRequestId) return;
  const lead = await prisma.quoteRequest.findUnique({
    where: { id: quoteRequestId },
    select: { status: true },
  });
  if (!lead || lead.status === to) return;
  const allowedFrom: Record<string, LeadStatus[]> = {
    QUOTED: ["NEW", "CONTACTED"],
    WON: ["NEW", "CONTACTED", "QUOTED", "LOST"],
    LOST: ["NEW", "CONTACTED", "QUOTED"],
  };
  if (!allowedFrom[to]?.includes(lead.status)) return;
  await prisma.quoteRequest.update({
    where: { id: quoteRequestId },
    data: { status: to },
  });
  await logActivity(
    "LEAD",
    quoteRequestId,
    staffId,
    "status",
    `${leadStatusName[lead.status]} → ${leadStatusName[to]}`,
  );
}

/* ----------------------------------------------------------- the editor */

export async function searchProductsForQuote(
  q: string,
): Promise<QuoteProductHit[]> {
  await requireStaff();
  const term = q.trim().slice(0, 100);
  const select = {
    id: true,
    name: true,
    sku: true,
    price: true,
    ...productLineSelect,
  } as const;
  const hit = (r: Prisma.ProductGetPayload<{ select: typeof select }>) => ({
    id: r.id,
    name: shownProduct(r),
    price: r.price,
    sku: r.sku,
    ...productLineFields(r),
  });
  if (!term) {
    // Nothing typed yet: the products quoted most recently
    const recent = await prisma.quotationItem.findMany({
      where: { product: { status: { not: "ARCHIVED" } } },
      orderBy: { quotation: { createdAt: "desc" } },
      distinct: ["productId"],
      take: 8,
      select: { product: { select } },
    });
    return recent.flatMap((r) => (r.product ? [hit(r.product)] : []));
  }
  if (term.length < 2) return [];
  const rows = await prisma.product.findMany({
    where: { ...productTextWhere(term), status: { not: "ARCHIVED" } },
    orderBy: [{ status: "asc" }, { name: "asc" }],
    take: 12,
    select,
  });
  return rows.map(hit);
}

/** One product's quotation details, for "Fill again from product". */
export async function productForQuote(
  id: string,
): Promise<QuoteProductHit | null> {
  await requireStaff();
  if (!z.string().uuid().safeParse(id).success) return null;
  const p = await prisma.product.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      sku: true,
      price: true,
      ...productLineSelect,
    },
  });
  return p
    ? {
        id: p.id,
        name: shownProduct(p),
        price: p.price,
        sku: p.sku,
        ...productLineFields(p),
      }
    : null;
}

/** The editor's customer picker; with nothing typed, the customers seen most recently. */
export async function searchCustomersForQuote(
  q: string,
): Promise<QuoteCustomerHit[]> {
  await requireStaff();
  const term = q.trim().slice(0, 100);
  if (term.length === 1) return [];
  const rows = await prisma.customer.findMany({
    where: term ? customerTextSearch(term) : {},
    orderBy: { lastSeenAt: "desc" },
    take: term ? 12 : 8,
    select: {
      ...contactSelect,
      id: true,
      city: true,
      paymentTermDays: true,
    },
  });
  return rows.map((c) => {
    return {
      id: c.id,
      label: c.company || c.name,
      name: c.name,
      company: c.company ?? "",
      phone: formatPhone(c.phone),
      email: c.email ?? "",
      address: c.address ?? c.city ?? "",
      contacts: contactsOf(c),
      paymentTermDays: c.paymentTermDays,
    };
  });
}

export async function saveQuotation(
  _prev: QuotationSaveState,
  formData: FormData,
): Promise<QuotationSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, saveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const { totals, problem } = docTotals(v);
  if (problem) return problem;
  if (v.validUntil < v.quoteDate)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: { validUntil: "Must be on or after the quotation date" },
    };

  const items = await docItems(v.lines);
  const signedById = await activeSigner(v.signedById);

  const customerId = await linkCustomer(
    { phone: v.phone, name: v.name, company: v.company, email: v.email },
    v.customerId,
  );
  const data = {
    customerId,
    name: v.name,
    company: v.company ?? null,
    phone: v.phone,
    email: v.email ?? null,
    address: v.address ?? null,
    attention: v.attention ?? null,
    subject: v.subject ?? null,
    reference: v.reference ?? null,
    quoteDate: new Date(`${v.quoteDate}T00:00:00Z`),
    ...docMoney(v, totals),
    validUntil: new Date(`${v.validUntil}T00:00:00Z`),
    deliveryTime: v.deliveryTime ?? null,
    warranty: v.warranty ?? null,
    paymentTerms: v.paymentTerms ?? null,
    notes: v.notes ?? null,
    terms: v.terms ?? null,
    signedById,
  };

  if (v.id) {
    const current = await prisma.quotation.findUnique({
      where: { id: v.id },
      select: {
        number: true,
        status: true,
        total: true,
        orderId: true,
        _count: { select: { invoices: liveInvoices } },
      },
    });
    if (!current) return { error: "This quotation no longer exists." };
    if (!quotationEditable(current))
      return {
        error:
          "Ordered, invoiced and declined quotations can't be changed. Make a copy to revise it.",
      };
    // Changed to match their PO: what they accepted before no longer stands
    const reopened = current.status === "ACCEPTED";
    const id = v.id;
    const done = await inTurn(async (tx) => {
      // Not if it was accepted, declined or ordered while this was being edited
      const { count } = await tx.quotation.updateMany({
        where: { id, status: current.status, orderId: null },
        data: reopened ? { status: "SENT", acceptedAt: null } : data,
      });
      if (!count)
        refuse(
          "This quotation was just accepted, closed or ordered. Reload the page to see it.",
        );
      await tx.quotationItem.deleteMany({ where: { quotationId: id } });
      await tx.quotation.update({
        where: { id },
        data: { ...data, items: { create: items } },
      });
      return {};
    });
    if ("refused" in done) return done.refused;
    await logActivity(
      "QUOTATION",
      v.id,
      staff.id,
      "edited",
      reopened
        ? "Changed after it was accepted: waiting for their PO or a new go-ahead"
        : current.status === "SENT"
          ? "Changed after sending: the customer's link shows the new version"
          : "Edited the draft",
    );
    await keepOnProducts(v.lines, staff.id, `quotation ${current.number}`);
    redirect(`/admin/quotations/${v.id}?saved=1`);
  }

  // A request can only be linked if it exists
  const quoteRequestId = v.quoteRequestId
    ? ((
        await prisma.quoteRequest.findUnique({
          where: { id: v.quoteRequestId },
          select: { id: true },
        })
      )?.id ?? null)
    : null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await prisma.quotation.create({
        select: { id: true, number: true },
        data: {
          ...data,
          number: await nextDocumentNumber("quotation"),
          publicToken: newToken(),
          quoteRequestId,
          createdById: staff.id,
          items: { create: items },
        },
      });
      await logActivity(
        "QUOTATION",
        created.id,
        staff.id,
        "created",
        "Created",
      );
      await logActivity(
        "CUSTOMER",
        customerId,
        staff.id,
        "quotation",
        `Quotation ${created.number} prepared`,
      );
      await linkRepairsToQuotation(v.repairIds, created);
      await keepOnProducts(v.lines, staff.id, `quotation ${created.number}`);
      if (quoteRequestId)
        await logActivity(
          "LEAD",
          quoteRequestId,
          staff.id,
          "quotation",
          `Quotation ${created.number} prepared`,
        );
      redirect(`/admin/quotations/${created.id}?saved=1`);
    } catch (e) {
      if (!isUniqueClash(e)) throw e;
    }
  }
  return { error: "Couldn't save the quotation. Please try again." };
}

/* ------------------------------------------------------- sending it out */

/** For quotations shared by hand (WhatsApp, printed): marks them sent. */
export async function markQuotationSent(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const q = await prisma.quotation.findUnique({
    where: { id },
    select: {
      status: true,
      quoteRequestId: true,
      customerId: true,
      number: true,
    },
  });
  if (!q) return { error: "This quotation no longer exists." };
  if (q.status !== "DRAFT") return { ok: true };
  await prisma.quotation.update({
    where: { id },
    data: { status: "SENT", sentAt: new Date() },
  });
  await logActivity(
    "QUOTATION",
    id,
    staff.id,
    "sent",
    "Shared by hand (WhatsApp, print or link)",
  );
  await logActivity(
    "CUSTOMER",
    q.customerId,
    staff.id,
    "sent",
    `Quotation ${q.number}`,
  );
  await advanceLead(q.quoteRequestId, "QUOTED", staff.id);
  refresh();
  return { ok: true };
}

export async function sendQuotationEmail(
  id: string,
  message: string,
): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  if (!mailConfigured())
    return {
      error:
        "Email sending isn't set up on the server yet. Download the PDF or share the link instead.",
    };
  const note = optionalText(2000).safeParse(message);
  if (!note.success)
    return { error: "Keep the message under 2,000 characters." };

  const doc = await loadQuotationDoc({ id });
  if (!doc) return { error: "This quotation no longer exists." };
  if (doc.status !== "DRAFT" && doc.status !== "SENT")
    return { error: "Only drafts and sent quotations can be emailed." };
  if (!doc.to.email)
    return {
      error: "Add the customer's email address to the quotation first.",
    };

  const pdf = await renderQuotationPdf(doc);
  const result = await emailQuotation(id, pdf, note.data);
  if (!result.ok) return { error: result.error };

  const q = await prisma.quotation.update({
    where: { id },
    data: {
      status: "SENT",
      ...(doc.status === "DRAFT" ? { sentAt: new Date() } : {}),
    },
    select: { quoteRequestId: true, customerId: true },
  });
  await logActivity(
    "QUOTATION",
    id,
    staff.id,
    "email",
    `Emailed to ${doc.to.email}`,
  );
  await logActivity(
    "CUSTOMER",
    q.customerId,
    staff.id,
    "email",
    `Quotation ${doc.number} emailed to ${doc.to.email}`,
  );
  await advanceLead(q.quoteRequestId, "QUOTED", staff.id);
  refresh();
  return { ok: true };
}

/* ------------------------------------------------------------- outcome */

export async function setQuotationOutcome(
  id: string,
  outcome: "ACCEPTED" | "DECLINED",
): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const q = await prisma.quotation.findUnique({
    where: { id },
    select: {
      status: true,
      quoteRequestId: true,
      customerId: true,
      number: true,
      orderId: true,
    },
  });
  if (!q) return { error: "This quotation no longer exists." };
  if (q.orderId) return { error: "This quotation is already an order." };
  if (q.status === outcome) return { ok: true };
  if (q.status === "INVOICED")
    return {
      error: "This quotation has an invoice. Void or delete the invoice first.",
    };

  const now = new Date();
  const { count } = await prisma.quotation.updateMany({
    where: { id, status: q.status, orderId: null },
    data:
      outcome === "ACCEPTED"
        ? { status: "ACCEPTED", acceptedAt: now, declinedAt: null }
        : { status: "DECLINED", declinedAt: now },
  });
  if (!count)
    return { error: "Someone else just changed this quotation. Reload it." };
  const word = outcome === "ACCEPTED" ? "accepted" : "declined";
  await logActivity(
    "QUOTATION",
    id,
    staff.id,
    outcome === "ACCEPTED" ? "status" : "declined",
    outcome === "ACCEPTED" ? "Marked as accepted" : "Customer declined",
  );
  await logActivity(
    "CUSTOMER",
    q.customerId,
    staff.id,
    "status",
    `Quotation ${q.number} ${word}`,
  );
  await advanceLead(
    q.quoteRequestId,
    outcome === "ACCEPTED" ? "WON" : "LOST",
    staff.id,
  );
  refresh();
  return { ok: true };
}

/* ------------------------------------------------------ turn into order */

const orderSchema = z
  .object({
    id: z.string().uuid(),
    district: z.enum(districts, "Choose the district"),
    zone: z
      .string()
      .refine(
        (z) => deliveryAreas.some((a) => a.id === z),
        "Choose a delivery area",
      ),
    area: optionalText(80),
    address: z
      .string()
      .trim()
      .min(8, "Enter the full delivery address")
      .max(300, "Keep this under 300 characters"),
  })
  .superRefine((v, ctx) => {
    const zone = deliveryAreas.find((a) => a.id === v.zone);
    if (zone?.district && zone.district !== v.district)
      ctx.addIssue({
        code: "custom",
        path: ["zone"],
        message: `${zone.label} is only for ${zone.district} district`,
      });
  });

/**
 * "Receive PO" (withPo=1: records the customer's purchase order and creates the sales order
 * together) and "Order without a PO".
 */
export async function convertQuotationToOrder(
  _prev: QuotationSaveState,
  formData: FormData,
): Promise<QuotationSaveState> {
  const staff = await requireStaff();
  const parsed = orderSchema.safeParse(
    Object.fromEntries(
      ["id", "district", "zone", "area", "address"].map((k) => [
        k,
        String(formData.get(k) ?? ""),
      ]),
    ),
  );
  // Checked with the address fields, so every mistake shows at once
  const poForm = formData.get("withPo") === "1" ? readPoForm(formData) : null;
  const poFailed = poForm && !("po" in poForm) ? poForm : null;
  const po: PoData | null = poForm && "po" in poForm ? poForm.po : null;
  if (!parsed.success || poFailed) {
    const fieldErrors: Record<string, string> = { ...poFailed?.fieldErrors };
    for (const issue of parsed.error?.issues ?? [])
      fieldErrors[String(issue.path[0])] ??= issue.message;
    return {
      error: poFailed?.error ?? "Please fix the highlighted fields.",
      fieldErrors,
    };
  }
  const v = parsed.data;
  const q = await prisma.quotation.findUnique({
    where: { id: v.id },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!q) return { error: "This quotation no longer exists." };
  if (q.orderId) return { error: "This quotation is already an order." };
  if (q.status !== "SENT" && q.status !== "ACCEPTED" && q.status !== "INVOICED")
    return { error: "Only sent or accepted quotations can become orders." };
  if (po) {
    const taken = await poNumberTaken(q.customerId, po.number, q.id);
    if (taken) return taken;
  }

  let order: { id: string; number: string } | null = null;
  for (let attempt = 0; attempt < 3 && !order; attempt++) {
    try {
      order = await prisma.$transaction(async (tx) => {
        const created = await tx.order.create({
          select: { id: true, number: true },
          data: {
            number: newReference("SO"),
            status: "CONFIRMED",
            customerId: q.customerId,
            name: q.name,
            company: q.company,
            phone: q.phone,
            email: q.email,
            district: v.district,
            deliveryZone: v.zone,
            area: v.area,
            address: v.address,
            notes: q.acceptNote,
            subtotal: q.subtotal,
            discount: q.discount,
            deliveryFee: q.deliveryFee,
            vatAmount: q.vatAmount,
            aitAmount: q.aitAmount,
            adjustment: q.adjustment,
            total: q.total,
            items: {
              create: q.items.map((i) => ({
                productId: i.productId,
                productName: shownName(i.name, i.brand, i.model),
                unitPrice: i.unitPrice,
                quantity: i.quantity,
                lineTotal: i.lineTotal,
              })),
            },
          },
        });
        // Only if nobody ordered or changed it in the meantime
        const { count } = await tx.quotation.updateMany({
          where: { id: q.id, orderId: null, updatedAt: q.updatedAt },
          data: {
            orderId: created.id,
            status: q.status === "INVOICED" ? "INVOICED" : "ACCEPTED",
            acceptedAt: q.acceptedAt ?? new Date(),
          },
        });
        if (!count) throw new Error("already-converted");
        if (po)
          await tx.customerPo.upsert({
            where: { quotationId: q.id },
            create: {
              ...po,
              quotationId: q.id,
              customerId: q.customerId,
              receivedById: staff.id,
            },
            update: po,
          });
        return created;
      });
    } catch (e) {
      if ((e as Error).message === "already-converted")
        return {
          error:
            "Someone else just ordered or changed this quotation. Reload the page to see it.",
        };
      if (!isUniqueClash(e)) throw e;
    }
  }
  if (!order) return { error: "Couldn't create the order. Please try again." };
  const against = po ? `, purchase order ${po.number}` : "";

  await prisma.customer.update({
    where: { id: q.customerId },
    data: {
      lastSeenAt: new Date(),
      address: [v.address, v.area, v.district].filter(Boolean).join(", "),
    },
  });
  await logActivity(
    "ORDER",
    order.id,
    staff.id,
    "order",
    `Created from quotation ${q.number}${against}`,
  );
  await logActivity(
    "QUOTATION",
    q.id,
    staff.id,
    "order",
    `Turned into order ${order.number}${against}`,
  );
  await logActivity(
    "CUSTOMER",
    q.customerId,
    staff.id,
    "order",
    `Order ${order.number} from quotation ${q.number}${against}`,
  );
  await advanceLead(q.quoteRequestId, "WON", staff.id);
  const orderId = order.id;
  sendLater(() => emailOrderStatus(orderId));
  redirect(`/admin/orders/${orderId}`);
}

/* ------------------------------------------------------- copy and delete */

/** A fresh draft with the same lines and terms: how to revise a sent or closed quotation. */
export async function duplicateQuotation(
  id: string,
): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const q = await prisma.quotation.findUnique({
    where: { id },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!q) return { error: "This quotation no longer exists." };
  const sales = await getSalesSettings();

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const copy = await prisma.quotation.create({
        select: { id: true },
        data: {
          number: await nextDocumentNumber("quotation"),
          publicToken: newToken(),
          customerId: q.customerId,
          quoteRequestId: q.quoteRequestId,
          name: q.name,
          company: q.company,
          phone: q.phone,
          email: q.email,
          address: q.address,
          attention: q.attention,
          subject: q.subject,
          // The copy gets its own number, which is also its reference
          reference: null,
          quoteDate: new Date(`${dhakaToday()}T00:00:00Z`),
          subtotal: q.subtotal,
          discount: q.discount,
          discountPercent: q.discountPercent,
          deliveryFee: q.deliveryFee,
          adjustment: q.adjustment,
          adjustmentLabel: q.adjustmentLabel,
          vatPercent: q.vatPercent,
          vatAmount: q.vatAmount,
          aitPercent: q.aitPercent,
          aitAmount: q.aitAmount,
          total: q.total,
          validUntil: new Date(
            `${addDays(dhakaToday(), sales.quoteValidDays)}T00:00:00Z`,
          ),
          deliveryTime: q.deliveryTime,
          warranty: q.warranty,
          paymentTerms: q.paymentTerms,
          notes: q.notes,
          terms: q.terms,
          createdById: staff.id,
          signedById: q.signedById,
          items: {
            create: q.items.map((i) => ({
              position: i.position,
              productId: i.productId,
              name: i.name,
              imageUrl: i.imageUrl,
              highlights: i.highlights,
              inTheBox: i.inTheBox,
              model: i.model,
              brand: i.brand,
              origin: i.origin,
              details: i.details,
              unit: i.unit,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              lineTotal: i.lineTotal,
              taxable: i.taxable,
            })),
          },
        },
      });
      await logActivity(
        "QUOTATION",
        copy.id,
        staff.id,
        "created",
        `Copied from ${q.number}`,
      );
      // The new version is the repair's price now, unless the old one was agreed
      if (q.status === "SENT" || q.status === "DECLINED")
        await prisma.repairJob.updateMany({
          where: {
            quotationId: q.id,
            OR: [{ status: { not: "RETURNED" } }, { outcome: "REPAIRED" }],
          },
          data: { quotationId: copy.id },
        });
      redirect(`/admin/quotations/${copy.id}/edit`);
    } catch (e) {
      if (!isUniqueClash(e)) throw e;
    }
  }
  return { error: "Couldn't copy the quotation. Please try again." };
}

/** Admins only. Quotations that became orders stay, as the order's record. */
export async function deleteQuotation(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const q = await prisma.quotation.findUnique({
    where: { id },
    select: { orderId: true },
  });
  if (!q) redirect("/admin/quotations");
  if (q.orderId)
    return {
      error: "This quotation became an order, so it's kept with the order.",
    };
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "QUOTATION", subjectId: id },
    }),
    prisma.quotation.delete({ where: { id } }),
  ]);
  redirect("/admin/quotations?deleted=1");
}

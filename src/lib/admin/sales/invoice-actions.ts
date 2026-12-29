// src/lib/admin/sales/invoice-actions.ts
// Back-office changes to invoices. Staff create, edit, send, void and copy them; only admins
// delete. Totals are recalculated here, never trusted from the browser. Invoices with
// payments can't be voided or deleted until the payments are removed.
"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { keepOnProducts } from "@/lib/admin/catalogue/product-keep";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { logActivities, logActivity } from "@/lib/admin/shared/activity-log";
import {
  activeSigner,
  type DocSaveState,
  dayField,
  docBaseSchema,
  docItems,
  docMoney,
  docTotals,
  parsePayload,
} from "@/lib/admin/shared/document-input";
import { nextDocumentNumber, withNumber } from "@/lib/admin/shared/numbering";
import { hold, inTurn, refuse, refuseField } from "@/lib/admin/shared/turns";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { linkCustomer } from "@/lib/customers";
import { dayDate, dhakaToday } from "@/lib/dates";
import { renderDocumentPdf } from "@/lib/documents/pdf/priced";
import { idSchema, optionalText } from "@/lib/forms/fields";
import { newToken } from "@/lib/forms/reference";
import { isUniqueClash } from "@/lib/forms/request-info";
import { TO_FIX } from "@/lib/forms/to-fix";
import { invoicePrintDoc, loadInvoiceDoc } from "@/lib/invoices/document";
import { dueDateFor } from "@/lib/invoices/terms";
import { emailInvoice } from "@/lib/mail/alerts";
import { mailConfigured } from "@/lib/mail/send";
import { prisma } from "@/lib/prisma";
import { paidStatus } from "./billing";

const saveSchema = docBaseSchema.extend({
  id: z.string().uuid().nullable(),
  quotationId: z.string().uuid().nullable(),
  orderId: z.string().uuid().nullable(),
  orderNumber: optionalText(60),
  invoiceDate: dayField("Pick the invoice date"),
  termDays: z.coerce.number().int().min(-2).max(365),
  dueDate: dayField("Pick the due date"),
});

export async function saveInvoice(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, saveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const { totals, problem } = docTotals(v);
  if (problem) return problem;
  if (v.dueDate < v.invoiceDate)
    return {
      error: TO_FIX,
      fieldErrors: { dueDate: "Must be on or after the invoice date" },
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
    orderNumber: v.orderNumber ?? null,
    invoiceDate: dayDate(v.invoiceDate),
    paymentTermDays: v.termDays,
    dueDate: dayDate(v.dueDate),
    ...docMoney(v, totals),
    notes: v.notes ?? null,
    terms: v.terms ?? null,
    signedById,
  };

  if (v.id) {
    const id = v.id;
    const was = await prisma.invoice.findUnique({
      where: { id },
      select: { number: true, customerId: true },
    });
    if (!was) return { error: "This invoice no longer exists." };
    const current = await inTurn(async (tx) => {
      for (const c of [...new Set([was.customerId, customerId])].sort())
        await hold(tx, "customer", c);
      const now = await tx.invoice.findUnique({
        where: { id },
        select: {
          status: true,
          amountPaid: true,
          credited: true,
          customerId: true,
          vatForms: { where: { cancelledAt: null }, select: { id: true } },
        },
      });
      if (!now) return refuse("This invoice no longer exists.");
      if (now.status === "VOID")
        refuse("Void invoices can't be changed. Make a copy instead.");
      if (now.vatForms.length)
        refuse(
          "This invoice has a Mushak 6.3, so it can't be changed. Make a credit note, or ask an admin to cancel the Mushak 6.3 first.",
        );
      if (now.credited > 0)
        refuse(
          "This invoice has a credit note, so it can't be changed. Make another credit note, or a new invoice.",
        );
      if (now.status === "PAID")
        refuse("Paid invoices can't be changed. Remove the payment first.");
      if (totals.total < now.amountPaid)
        refuseField(
          "lines",
          `${now.amountPaid.toLocaleString("en-US")} taka has already been paid: the total can't be less.`,
        );
      if (now.amountPaid > 0 && customerId !== now.customerId)
        refuse(
          "Payments from this customer are applied to the invoice, so it can't move to another customer.",
        );
      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
      await tx.invoice.update({
        where: { id },
        data: {
          ...data,
          status: paidStatus(now.status, totals.total, now.amountPaid),
          items: { create: items },
        },
      });
      return now;
    });
    if ("refused" in current) return current.refused;
    await logActivity(
      "INVOICE",
      v.id,
      staff.id,
      "edited",
      current.status === "DRAFT"
        ? "Edited the draft"
        : "Changed after sending: the customer's link shows the new version",
    );
    await keepOnProducts(v.lines, staff.id, `invoice ${was.number}`);
    redirect(`/admin/invoices/${v.id}?saved=1`);
  }

  // Links only to records that exist
  const [quotation, order] = await Promise.all([
    v.quotationId
      ? prisma.quotation.findUnique({
          where: { id: v.quotationId },
          select: { id: true, number: true, orderId: true },
        })
      : null,
    v.orderId
      ? prisma.order.findUnique({
          where: { id: v.orderId },
          select: { id: true, number: true },
        })
      : null,
  ]);
  const saleId = order?.id ?? quotation?.orderId;
  const created = await withNumber("invoice", () =>
    inTurn(async (tx) => {
      if (saleId) {
        await hold(tx, "order", saleId);
        const sale = await tx.order.findUnique({
          where: { id: saleId },
          select: { number: true, status: true },
        });
        if (sale?.status === "CANCELLED")
          refuse(
            `Order ${sale.number} is cancelled. Reopen it before invoicing it.`,
          );
      }
      const row = await tx.invoice.create({
        select: { id: true, number: true },
        data: {
          ...data,
          number: await nextDocumentNumber("invoice", tx),
          publicToken: newToken(),
          quotationId: quotation?.id ?? null,
          orderId: order?.id ?? null,
          createdById: staff.id,
          items: { create: items },
        },
      });
      if (quotation)
        await tx.quotation.updateMany({
          where: { id: quotation.id, status: { not: "INVOICED" } },
          data: { status: "INVOICED" },
        });
      return row;
    }),
  );
  if ("refused" in created) return created.refused;
  const from = quotation
    ? ` from quotation ${quotation.number}`
    : order
      ? ` from order ${order.number}`
      : "";
  const by = { staffId: staff.id };
  await logActivities([
    {
      ...by,
      subjectType: "INVOICE",
      subjectId: created.id,
      action: "created",
      detail: `Created${from}`,
    },
    {
      ...by,
      subjectType: "CUSTOMER",
      subjectId: customerId,
      action: "invoice",
      detail: `Invoice ${created.number} created${from}`,
    },
    ...[
      { subjectType: "QUOTATION" as const, subjectId: quotation?.id },
      { subjectType: "ORDER" as const, subjectId: order?.id },
    ].flatMap(({ subjectType, subjectId }) =>
      subjectId
        ? [
            {
              ...by,
              subjectType,
              subjectId,
              action: "invoice",
              detail: `Invoice ${created.number} created`,
            },
          ]
        : [],
    ),
  ]);
  await keepOnProducts(v.lines, staff.id, `invoice ${created.number}`);
  redirect(`/admin/invoices/${created.id}?saved=1`);
}

/* ------------------------------------------------------- sending it out */

/** For invoices handed over or shared by hand: marks them sent. */
export async function markInvoiceSent(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const inv = await prisma.invoice.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!inv) return { error: "This invoice no longer exists." };
  if (inv.status !== "DRAFT") return { ok: true };
  await prisma.invoice.update({
    where: { id },
    data: { status: "SENT", sentAt: new Date() },
  });
  await logActivity(
    "INVOICE",
    id,
    staff.id,
    "sent",
    "Marked as sent (handed over, WhatsApp, print or link)",
  );
  refresh();
  return { ok: true };
}

export async function sendInvoiceEmail(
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
  const doc = await loadInvoiceDoc({ id });
  if (!doc) return { error: "This invoice no longer exists." };
  if (doc.status === "VOID") return { error: "Void invoices aren't sent." };
  if (!doc.to.email)
    return { error: "Add the customer's email address to the invoice first." };

  const pdf = await renderDocumentPdf(invoicePrintDoc(doc));
  const result = await emailInvoice(doc, pdf, note.data);
  if (!result.ok) return { error: result.error };
  if (doc.status === "DRAFT")
    await prisma.invoice.update({
      where: { id },
      data: { status: "SENT", sentAt: new Date() },
    });
  await logActivity(
    "INVOICE",
    id,
    staff.id,
    "email",
    `Emailed to ${doc.to.email}`,
  );
  await logActivity(
    "CUSTOMER",
    doc.customerId,
    staff.id,
    "email",
    `Invoice ${doc.number} emailed to ${doc.to.email}`,
  );
  refresh();
  return { ok: true };
}

/* --------------------------------------------------------- void, copy */

export async function voidInvoice(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const inv = await prisma.invoice.findUnique({
    where: { id },
    select: { customerId: true },
  });
  if (!inv) return { error: "This invoice no longer exists." };
  const done = await inTurn(async (tx) => {
    await hold(tx, "customer", inv.customerId);
    const now = await tx.invoice.findUnique({
      where: { id },
      select: {
        status: true,
        amountPaid: true,
        credited: true,
        quotationId: true,
        vatForms: { where: { cancelledAt: null }, select: { id: true } },
      },
    });
    if (!now) return refuse("This invoice no longer exists.");
    if (now.status === "VOID") return { changed: false };
    if (now.vatForms.length)
      refuse(
        "This invoice has a Mushak 6.3. Make a credit note, or ask an admin to cancel the Mushak 6.3 first.",
      );
    if (now.credited > 0)
      refuse(
        "This invoice has a credit note, so it can't be voided. Credit the rest of it instead.",
      );
    if (now.amountPaid > 0)
      refuse(
        "Payments are applied to this invoice. Remove them from the payments first.",
      );
    await tx.invoice.update({
      where: { id },
      data: { status: "VOID", voidedAt: new Date() },
    });
    await freeQuotation(tx, now.quotationId);
    return { changed: true };
  });
  if ("refused" in done) return { error: done.refused.error };
  if (done.changed)
    await logActivity("INVOICE", id, staff.id, "status", "Voided");
  refresh();
  return { ok: true };
}

/** A quotation whose invoices are all void or gone is accepted again, not invoiced. */
async function freeQuotation(tx: Db, quotationId: string | null) {
  if (!quotationId) return;
  const others = await tx.invoice.count({
    where: { quotationId, status: { not: "VOID" } },
  });
  if (!others)
    await tx.quotation.updateMany({
      where: { id: quotationId, status: "INVOICED" },
      data: { status: "ACCEPTED" },
    });
}

/** Makes a fresh draft with the same customer and lines, dated today. */
export async function duplicateInvoice(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!inv) return { error: "This invoice no longer exists." };
  const today = dhakaToday();
  const {
    id: _id,
    number: _n,
    status: _s,
    publicToken: _t,
    sentAt: _sa,
    voidedAt: _v,
    amountPaid: _p,
    credited: _cr,
    vatIncluded: _vi,
    createdAt: _c,
    updatedAt: _u,
    createdById: _cb,
    quotationId: _q,
    orderId: _o,
    items,
    ...rest
  } = inv;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const copy = await prisma.invoice.create({
        select: { id: true },
        data: {
          ...rest,
          number: await nextDocumentNumber("invoice"),
          publicToken: newToken(),
          invoiceDate: dayDate(today),
          dueDate: dayDate(dueDateFor(today, inv.paymentTermDays)),
          createdById: staff.id,
          items: {
            create: items.map(({ id: _i, invoiceId: _iv, ...item }) => item),
          },
        },
      });
      await logActivity(
        "INVOICE",
        copy.id,
        staff.id,
        "created",
        `Copied from ${inv.number}`,
      );
      redirect(`/admin/invoices/${copy.id}/edit`);
    } catch (e) {
      if (!isUniqueClash(e)) throw e;
    }
  }
  return { error: "Couldn't copy the invoice. Please try again." };
}

/** Admins only, and only without payments (void keeps the number in the books). */
export async function deleteInvoice(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const inv = await prisma.invoice.findUnique({
    where: { id },
    select: { customerId: true },
  });
  if (!inv) redirect("/admin/invoices");
  const done = await inTurn(async (tx) => {
    await hold(tx, "customer", inv.customerId);
    const now = await tx.invoice.findUnique({
      where: { id },
      select: {
        quotationId: true,
        _count: { select: { allocations: true, creditNotes: true } },
        vatForms: { where: { cancelledAt: null }, select: { id: true } },
      },
    });
    if (!now) return {};
    if (now.vatForms.length)
      refuse("This invoice has a Mushak 6.3. Cancel that first.");
    if (now._count.creditNotes)
      refuse("This invoice has a credit note. Delete that first.");
    if (now._count.allocations)
      refuse("Payments are applied to this invoice. Remove them first.");
    await tx.activity.deleteMany({
      where: { subjectType: "INVOICE", subjectId: id },
    });
    await tx.invoice.delete({ where: { id } });
    await freeQuotation(tx, now.quotationId);
    return {};
  });
  if ("refused" in done) return { error: done.refused.error };
  redirect("/admin/invoices?deleted=1");
}

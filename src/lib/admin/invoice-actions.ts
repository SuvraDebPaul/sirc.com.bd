// src/lib/admin/invoice-actions.ts
// Back-office changes to invoices. Staff create, edit, send, void and copy them; only admins
// delete. Totals are recalculated here, never trusted from the browser. Invoices with
// payments can't be voided or deleted until the payments are removed.
"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { linkCustomer } from "@/lib/customers";
import { optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import { invoicePrintDoc, loadInvoiceDoc } from "@/lib/invoices/document";
import { dueDateFor } from "@/lib/invoices/terms";
import { emailInvoice } from "@/lib/mail/alerts";
import { mailConfigured } from "@/lib/mail/send";
import { prisma } from "@/lib/prisma";
import { dhakaToday } from "@/lib/quotations/dates";
import { renderDocumentPdf } from "@/lib/quotations/pdf";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { paidStatus } from "./billing";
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
import { nextDocumentNumber } from "./numbering";

const idSchema = z.string().uuid();
const newToken = () => randomBytes(18).toString("base64url");
const day = (d: string) => new Date(`${d}T00:00:00Z`);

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
      error: "Please fix the highlighted fields.",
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
    invoiceDate: day(v.invoiceDate),
    paymentTermDays: v.termDays,
    dueDate: day(v.dueDate),
    ...docMoney(v, totals),
    notes: v.notes ?? null,
    terms: v.terms ?? null,
    signedById,
  };

  if (v.id) {
    const current = await prisma.invoice.findUnique({
      where: { id: v.id },
      select: {
        status: true,
        amountPaid: true,
        credited: true,
        customerId: true,
        vatForms: { where: { cancelledAt: null }, select: { id: true } },
      },
    });
    if (!current) return { error: "This invoice no longer exists." };
    if (current.status === "PAID" || current.status === "VOID")
      return {
        error:
          current.status === "VOID"
            ? "Void invoices can't be changed. Make a copy instead."
            : "Paid invoices can't be changed. Remove the payment first.",
      };
    if (current.vatForms.length)
      return {
        error:
          "This invoice has a Mushak 6.3, so it can't be changed. Make a credit note, or ask an admin to cancel the Mushak 6.3 first.",
      };
    if (current.credited > 0)
      return {
        error:
          "This invoice has a credit note, so it can't be changed. Make another credit note, or a new invoice.",
      };
    if (totals.total < current.amountPaid)
      return {
        error: "Please fix the highlighted fields.",
        fieldErrors: {
          lines: `${current.amountPaid.toLocaleString("en-US")} taka has already been paid: the total can't be less.`,
        },
      };
    if (current.amountPaid > 0 && customerId !== current.customerId)
      return {
        error:
          "Payments from this customer are applied to the invoice, so it can't move to another customer.",
      };
    await prisma.$transaction([
      prisma.invoiceItem.deleteMany({ where: { invoiceId: v.id } }),
      prisma.invoice.update({
        where: { id: v.id },
        data: {
          ...data,
          status: paidStatus(current.status, totals.total, current.amountPaid),
          items: { create: items },
        },
      }),
    ]);
    await logActivity(
      "INVOICE",
      v.id,
      staff.id,
      "edited",
      current.status === "DRAFT"
        ? "Edited the draft"
        : "Changed after sending: the customer's link shows the new version",
    );
    redirect(`/admin/invoices/${v.id}?saved=1`);
  }

  // Links only to records that exist
  const [quotation, order] = await Promise.all([
    v.quotationId
      ? prisma.quotation.findUnique({
          where: { id: v.quotationId },
          select: { id: true, number: true, status: true },
        })
      : null,
    v.orderId
      ? prisma.order.findUnique({
          where: { id: v.orderId },
          select: { id: true, number: true, customerId: true },
        })
      : null,
  ]);

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await prisma.invoice.create({
        select: { id: true, number: true },
        data: {
          ...data,
          number: await nextDocumentNumber("invoice"),
          publicToken: newToken(),
          quotationId: quotation?.id ?? null,
          orderId: order?.id ?? null,
          createdById: staff.id,
          items: { create: items },
        },
      });
      const from = quotation
        ? ` from quotation ${quotation.number}`
        : order
          ? ` from order ${order.number}`
          : "";
      await logActivity(
        "INVOICE",
        created.id,
        staff.id,
        "created",
        `Created${from}`,
      );
      await logActivity(
        "CUSTOMER",
        customerId,
        staff.id,
        "invoice",
        `Invoice ${created.number} created${from}`,
      );
      if (quotation) {
        if (quotation.status !== "INVOICED")
          await prisma.quotation.update({
            where: { id: quotation.id },
            data: { status: "INVOICED" },
          });
        await logActivity(
          "QUOTATION",
          quotation.id,
          staff.id,
          "invoice",
          `Invoice ${created.number} created`,
        );
      }
      if (order)
        await logActivity(
          "ORDER",
          order.id,
          staff.id,
          "invoice",
          `Invoice ${created.number} created`,
        );
      redirect(`/admin/invoices/${created.id}?saved=1`);
    } catch (e) {
      if (!isUniqueClash(e)) throw e;
    }
  }
  return { error: "Couldn't save the invoice. Please try again." };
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
    select: {
      status: true,
      amountPaid: true,
      credited: true,
      vatForms: { where: { cancelledAt: null }, select: { id: true } },
    },
  });
  if (!inv) return { error: "This invoice no longer exists." };
  if (inv.status === "VOID") return { ok: true };
  if (inv.vatForms.length)
    return {
      error:
        "This invoice has a Mushak 6.3. Make a credit note, or ask an admin to cancel the Mushak 6.3 first.",
    };
  if (inv.credited > 0)
    return {
      error:
        "This invoice has a credit note, so it can't be voided. Credit the rest of it instead.",
    };
  if (inv.amountPaid > 0)
    return {
      error:
        "Payments are applied to this invoice. Remove them from the payments first.",
    };
  await prisma.invoice.update({
    where: { id },
    data: { status: "VOID", voidedAt: new Date() },
  });
  await logActivity("INVOICE", id, staff.id, "status", "Voided");
  refresh();
  return { ok: true };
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
          invoiceDate: day(today),
          dueDate: day(dueDateFor(today, inv.paymentTermDays)),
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
    select: {
      quotationId: true,
      _count: { select: { allocations: true, creditNotes: true } },
      vatForms: { where: { cancelledAt: null }, select: { id: true } },
    },
  });
  if (!inv) redirect("/admin/invoices");
  if (inv.vatForms.length)
    return { error: "This invoice has a Mushak 6.3. Cancel that first." };
  if (inv._count.creditNotes)
    return { error: "This invoice has a credit note. Delete that first." };
  if (inv._count.allocations)
    return {
      error: "Payments are applied to this invoice. Remove them first.",
    };
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "INVOICE", subjectId: id },
    }),
    prisma.invoice.delete({ where: { id } }),
  ]);
  // The quotation goes back to accepted if this was its only invoice
  if (inv.quotationId) {
    const others = await prisma.invoice.count({
      where: { quotationId: inv.quotationId },
    });
    if (!others)
      await prisma.quotation.updateMany({
        where: { id: inv.quotationId, status: "INVOICED" },
        data: { status: "ACCEPTED" },
      });
  }
  redirect("/admin/invoices?deleted=1");
}

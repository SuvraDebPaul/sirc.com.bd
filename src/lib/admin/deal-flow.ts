// src/lib/admin/deal-flow.ts
// One deal from first contact to money in the bank:
//   lead → quotation(s) → customer's PO → sales order(s) → delivery challans → invoices →
//   payments.
// Start from any document and this finds the rest, works out which steps are done and
// what to do next. Website orders (no lead or quotation) only have the last four steps.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { invoiceDue } from "@/lib/invoices/terms";
import { unusedOf } from "@/lib/payments/unused";
import { prisma } from "@/lib/prisma";
import { formatDay } from "@/lib/quotations/dates";
import type {
  DeliveryStatus,
  InvoiceStatus,
  LeadSource,
  LeadStatus,
  OrderStatus,
  QuotationStatus,
} from "../../../generated/prisma/enums";
import {
  deliveryStatusName,
  invoiceState,
  invoiceStatusName,
  leadSourceName,
  leadStatusName,
  orderStatusName,
  quotationState,
  quotationStatusName,
  type statusTone,
} from "./labels";

export type FlowAnchor =
  | { lead: string }
  | { quotation: string }
  | { order: string }
  | { delivery: string }
  | { invoice: string };

export type FlowDoc = {
  id: string;
  number: string;
  href: string;
  status: keyof typeof statusTone;
  statusLabel: string;
  detail?: string;
  /** The page being looked at. */
  current: boolean;
};

export type FlowStepKey =
  | "request"
  | "quotation"
  | "po"
  | "order"
  | "delivery"
  | "invoice"
  | "payment";

export type FlowStep = {
  key: FlowStepKey;
  title: string;
  state: "done" | "active" | "todo" | "skipped";
  /** One line under the title, e.g. "2 of 5 units delivered". */
  summary: string;
  docs: FlowDoc[];
};

export type FlowAction = { label: string; href: string; primary?: boolean };

export type DealFlow = { steps: FlowStep[]; actions: FlowAction[] };

const money = formatPrice;

export async function getDealFlow(
  anchor: FlowAnchor,
): Promise<DealFlow | null> {
  await requireStaff();
  let leadId: string | null = null;
  const qIds = new Set<string>();
  const oIds = new Set<string>();

  // Up from the anchor
  if ("invoice" in anchor) {
    const inv = await prisma.invoice.findUnique({
      where: { id: anchor.invoice },
      select: { quotationId: true, orderId: true },
    });
    if (!inv) return null;
    if (inv.quotationId) qIds.add(inv.quotationId);
    if (inv.orderId) oIds.add(inv.orderId);
  } else if ("delivery" in anchor) {
    const d = await prisma.delivery.findUnique({
      where: { id: anchor.delivery },
      select: { orderId: true },
    });
    if (!d?.orderId) return null;
    oIds.add(d.orderId);
  } else if ("order" in anchor) oIds.add(anchor.order);
  else if ("quotation" in anchor) qIds.add(anchor.quotation);
  else leadId = anchor.lead;

  if (oIds.size) {
    const qs = await prisma.quotation.findMany({
      where: { orderId: { in: [...oIds] } },
      select: { id: true },
    });
    for (const q of qs) qIds.add(q.id);
  }
  if (!leadId && qIds.size) {
    const q = await prisma.quotation.findFirst({
      where: { id: { in: [...qIds] }, quoteRequestId: { not: null } },
      select: { quoteRequestId: true },
    });
    leadId = q?.quoteRequestId ?? null;
  }

  // Down from the top
  const [lead, quotations] = await Promise.all([
    leadId
      ? prisma.quoteRequest.findUnique({
          where: { id: leadId },
          select: {
            id: true,
            reference: true,
            status: true,
            source: true,
          },
        })
      : null,
    prisma.quotation.findMany({
      where: {
        OR: [
          { id: { in: [...qIds] } },
          ...(leadId ? [{ quoteRequestId: leadId }] : []),
        ],
      },
      orderBy: { quoteDate: "asc" },
      select: {
        id: true,
        number: true,
        status: true,
        validUntil: true,
        total: true,
        orderId: true,
        customerPo: {
          select: {
            id: true,
            number: true,
            date: true,
            payments: {
              select: {
                id: true,
                number: true,
                amount: true,
                allocations: { select: { amount: true } },
                refunds: { select: { amount: true } },
              },
            },
          },
        },
      },
    }),
  ]);
  for (const q of quotations) {
    qIds.add(q.id);
    if (q.orderId) oIds.add(q.orderId);
  }
  const [orders, deliveries, invoices] = await Promise.all([
    prisma.order.findMany({
      where: { id: { in: [...oIds] } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        number: true,
        status: true,
        total: true,
        items: { select: { quantity: true } },
      },
    }),
    prisma.delivery.findMany({
      where: { orderId: { in: [...oIds] } },
      orderBy: [{ date: "asc" }, { number: "asc" }],
      select: {
        id: true,
        number: true,
        status: true,
        orderId: true,
        items: { select: { quantity: true } },
      },
    }),
    prisma.invoice.findMany({
      where: {
        OR: [
          { quotationId: { in: [...qIds] } },
          { orderId: { in: [...oIds] } },
        ],
      },
      orderBy: [{ invoiceDate: "asc" }, { number: "asc" }],
      select: {
        id: true,
        number: true,
        status: true,
        dueDate: true,
        total: true,
        credited: true,
        amountPaid: true,
        creditNotes: {
          orderBy: { number: "asc" },
          select: {
            id: true,
            number: true,
            total: true,
            net: true,
            items: { select: { goods: true, amount: true } },
          },
        },
        allocations: {
          select: {
            amount: true,
            payment: { select: { id: true, number: true, date: true } },
          },
        },
      },
    }),
  ]);

  const is = (key: string, id: string) =>
    key in anchor && (anchor as Record<string, string>)[key] === id;

  /* ---------------------------------------------------------- the steps */
  const liveOrders = orders.filter((o) => o.status !== "CANCELLED");
  const liveInvoices = invoices.filter((i) => i.status !== "VOID");
  const ordered = liveOrders.reduce(
    (n, o) => n + o.items.reduce((m, i) => m + i.quantity, 0),
    0,
  );
  const units = (states: DeliveryStatus[]) =>
    deliveries
      .filter((d) => states.includes(d.status))
      .reduce((n, d) => n + d.items.reduce((m, i) => m + i.quantity, 0), 0);
  const delivered = units(["DELIVERED"]);
  // Taken off an invoice to be invoiced again
  const toInvoiceAgain = (i: (typeof liveInvoices)[number]) =>
    i.creditNotes.reduce((n, c) => {
      const part = c.items.reduce(
        (m, l) => m + (l.goods === "UNBILLED" ? Number(l.amount) : 0),
        0,
      );
      return n + (Number(c.net) ? (Number(c.total) * part) / Number(c.net) : 0);
    }, 0);
  const invoiced = Math.round(
    liveInvoices.reduce((n, i) => n + i.total - toInvoiceAgain(i), 0),
  );
  const orderTotal = liveOrders.reduce((n, o) => n + o.total, 0);
  const paid = liveInvoices.reduce((n, i) => n + i.amountPaid, 0);
  const due = liveInvoices.reduce((n, i) => n + invoiceDue(i), 0);
  const pos = quotations.flatMap((q) =>
    q.customerPo ? [{ ...q.customerPo, quotationId: q.id }] : [],
  );
  // Paid against a PO and not used on an invoice yet
  const advances = pos
    .flatMap((po) => po.payments)
    .map((p) => ({
      id: p.id,
      number: p.number,
      amount: unusedOf(p),
    }))
    .filter((p) => p.amount > 0);
  const advance = advances.reduce((n, p) => n + p.amount, 0);
  const quoteReady = quotations.filter((q) =>
    (["SENT", "ACCEPTED", "INVOICED"] as QuotationStatus[]).includes(q.status),
  );

  const request: FlowStep = lead
    ? {
        key: "request",
        title: "Lead",
        state: "done",
        summary: leadSourceName[lead.source as LeadSource],
        docs: [
          {
            id: lead.id,
            number: lead.reference,
            href: `/admin/leads/${lead.id}`,
            status: lead.status,
            statusLabel: leadStatusName[lead.status as LeadStatus],
            current: is("lead", lead.id),
          },
        ],
      }
    : {
        key: "request",
        title: "Lead",
        state: "skipped",
        summary: quotations.length
          ? "Quoted directly"
          : "Ordered on the website",
        docs: [],
      };

  const quotationStep: FlowStep = {
    key: "quotation",
    title: "Quotation",
    state: !quotations.length
      ? orders.length
        ? "skipped"
        : "active"
      : quotations.some(
            (q) => q.status === "ACCEPTED" || q.status === "INVOICED",
          ) || liveOrders.length
        ? "done"
        : "active",
    summary: !quotations.length
      ? orders.length
        ? "Not needed"
        : "Not quoted yet"
      : quotations.length === 1
        ? money(quotations[0].total)
        : `${quotations.length} versions`,
    docs: quotations.map((q) => {
      const st = quotationState(q.status, q.validUntil);
      return {
        id: q.id,
        number: q.number,
        href: `/admin/quotations/${q.id}`,
        status: st,
        statusLabel: quotationStatusName[st],
        current: is("quotation", q.id),
      };
    }),
  };

  const poStep: FlowStep = {
    key: "po",
    title: "Customer PO",
    state: pos.length
      ? "done"
      : liveOrders.length
        ? "skipped"
        : quoteReady.length
          ? "active"
          : "todo",
    summary: pos.length
      ? `Dated ${pos.map((po) => formatDay(po.date)).join(", ")}`
      : liveOrders.length
        ? "Ordered without a PO"
        : quoteReady.length
          ? "Waiting for their PO"
          : "After the quotation",
    docs: pos.map((po) => ({
      id: po.id,
      number: po.number,
      href: `/admin/quotations/${po.quotationId}#po`,
      status: "ACCEPTED",
      statusLabel: "PO",
      current: false,
    })),
  };

  const orderStep: FlowStep = {
    key: "order",
    title: "Sales order",
    state: liveOrders.length ? "done" : quoteReady.length ? "active" : "todo",
    summary: liveOrders.length
      ? money(orderTotal)
      : quoteReady.length
        ? "Made when the PO is received"
        : "After the PO",
    docs: orders.map((o) => ({
      id: o.id,
      number: o.number,
      href: `/admin/orders/${o.id}`,
      status: o.status,
      statusLabel: orderStatusName[o.status as OrderStatus],
      current: is("order", o.id),
    })),
  };

  const deliveryStep: FlowStep = {
    key: "delivery",
    title: "Delivery",
    state: !liveOrders.length
      ? "todo"
      : ordered && delivered >= ordered
        ? "done"
        : "active",
    summary: !liveOrders.length
      ? "After the order"
      : `${delivered} of ${ordered} unit${ordered === 1 ? "" : "s"} delivered`,
    docs: deliveries.map((d) => ({
      id: d.id,
      number: d.number,
      href: `/admin/deliveries/${d.id}`,
      status: d.status,
      statusLabel: deliveryStatusName[d.status],
      detail: `${d.items.reduce((n, i) => n + i.quantity, 0)} units`,
      current: is("delivery", d.id),
    })),
  };

  const invoiceStep: FlowStep = {
    key: "invoice",
    title: "Invoice",
    state:
      liveInvoices.length && (!liveOrders.length || invoiced >= orderTotal)
        ? "done"
        : liveOrders.length || liveInvoices.length
          ? "active"
          : "todo",
    summary: liveInvoices.length
      ? `${money(invoiced)} invoiced`
      : liveOrders.length
        ? "Not invoiced yet"
        : "After the order",
    docs: invoices.flatMap((i): FlowDoc[] => {
      const st = invoiceState(i.status as InvoiceStatus, i.dueDate);
      return [
        {
          id: i.id,
          number: i.number,
          href: `/admin/invoices/${i.id}`,
          status: st,
          statusLabel: invoiceStatusName[st],
          detail: money(i.total),
          current: is("invoice", i.id),
        },
        ...i.creditNotes.map((c) => ({
          id: c.id,
          number: c.number,
          href: `/admin/credit-notes/${c.id}`,
          status: "VOID" as const,
          statusLabel: "Credit note",
          detail: `−${money(Number(c.total))}`,
          current: false,
        })),
      ];
    }),
  };

  const payments = new Map<
    string,
    { id: string; number: string; amount: number }
  >();
  for (const inv of invoices)
    for (const a of inv.allocations) {
      const p = payments.get(a.payment.id) ?? {
        id: a.payment.id,
        number: a.payment.number,
        amount: 0,
      };
      p.amount += a.amount;
      payments.set(p.id, p);
    }
  for (const a of advances) {
    const p = payments.get(a.id) ?? { ...a, amount: 0 };
    p.amount += a.amount;
    payments.set(p.id, p);
  }
  const paymentStep: FlowStep = {
    key: "payment",
    title: "Payment",
    state: !liveInvoices.length
      ? advance
        ? "active"
        : "todo"
      : due <= 0
        ? "done"
        : "active",
    summary: !liveInvoices.length
      ? advance
        ? `${money(advance)} advance received`
        : "After the invoice"
      : due <= 0
        ? `${money(paid)} received in full`
        : `${money(paid)} received · ${money(due)} due${advance ? ` · ${money(advance)} advance to apply` : ""}`,
    docs: [...payments.values()].map((p) => ({
      id: p.id,
      number: p.number,
      href: `/admin/payments/${p.id}`,
      status: "PAID",
      statusLabel: money(p.amount),
      current: false,
    })),
  };

  /* -------------------------------------------------------- what's next */
  const actions: FlowAction[] = [];
  if (
    lead &&
    !quotations.length &&
    lead.status !== "LOST" &&
    lead.status !== "SPAM"
  )
    actions.push({
      label: "Create quotation",
      href: `/admin/quotations/new?lead=${lead.id}`,
      primary: true,
    });
  const draft = quotations.find((q) => q.status === "DRAFT");
  if (draft && !liveOrders.length && !quoteReady.length)
    actions.push({
      label: `Send ${draft.number}`,
      href: `/admin/quotations/${draft.id}#send`,
      primary: true,
    });
  const convertible = [...quoteReady].reverse().find((q) => !q.orderId);
  if (convertible && !liveOrders.length)
    actions.push({
      label: `Receive PO for ${convertible.number}`,
      href: `/admin/quotations/${convertible.id}#convert`,
      primary: true,
    });
  for (const o of liveOrders) {
    const onChallans = deliveries
      .filter((d) => d.orderId === o.id && d.status !== "CANCELLED")
      .reduce((n, d) => n + d.items.reduce((m, x) => m + x.quantity, 0), 0);
    const left = o.items.reduce((n, x) => n + x.quantity, 0) - onChallans;
    if (left > 0)
      actions.push({
        label: `Delivery challan for ${o.number}`,
        href: `/admin/deliveries/new?order=${o.id}`,
        primary: !actions.some((a) => a.primary),
      });
  }
  const inTransit = deliveries.find((d) => d.status === "DISPATCHED");
  if (inTransit)
    actions.push({
      label: `Confirm ${inTransit.number} delivered`,
      href: `/admin/deliveries/${inTransit.id}#status`,
    });
  const draftChallan = deliveries.find((d) => d.status === "DRAFT");
  if (draftChallan)
    actions.push({
      label: `Dispatch ${draftChallan.number}`,
      href: `/admin/deliveries/${draftChallan.id}#status`,
    });
  const toInvoice = invoiced < orderTotal ? liveOrders[0] : null;
  if (toInvoice)
    actions.push({
      label: liveInvoices.length
        ? "Invoice the rest"
        : `Invoice ${toInvoice.number}`,
      href: `/admin/invoices/new?order=${toInvoice.id}`,
      primary: !actions.some((a) => a.primary),
    });
  const unpaid = liveInvoices.find(
    (i) => i.status !== "DRAFT" && invoiceDue(i) > 0,
  );
  if (advances.length && liveInvoices.some((i) => invoiceDue(i) > 0))
    actions.push({
      label: `Apply advance ${advances[0].number} to the invoice`,
      href: `/admin/payments/${advances[0].id}/edit`,
      primary: !actions.some((a) => a.primary),
    });
  if (unpaid)
    actions.push({
      label: `Record payment for ${unpaid.number}`,
      href: `/admin/payments/new?invoice=${unpaid.id}`,
      primary: !actions.some((a) => a.primary),
    });
  const draftInvoice = liveInvoices.find((i) => i.status === "DRAFT");
  if (draftInvoice)
    actions.push({
      label: `Send ${draftInvoice.number}`,
      href: `/admin/invoices/${draftInvoice.id}#send`,
    });

  const fulfilment = [orderStep, deliveryStep, invoiceStep, paymentStep];
  const website = !lead && !quotations.length && orders.length > 0;
  return {
    steps: website
      ? fulfilment
      : [request, quotationStep, poStep, ...fulfilment],
    actions: actions.slice(0, 4),
  };
}

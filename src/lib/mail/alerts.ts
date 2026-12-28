// src/lib/mail/alerts.ts
// Who gets an email when:
//   staff (Settings → Alert emails): new order, new quote request, quotation accepted online
//   customers (if they gave an email): order received, order status changes, request
//   received, and the quotation itself (sent by staff, with the PDF attached).
// Background emails run after the response (sendLater), so a slow mail server never
// slows down checkout. They're best-effort: the back office shows everything anyway.
import "server-only";
import { after } from "next/server";
import { deliveryAreaLabel, orderStatusLabel } from "@/config/commerce";
import { siteConfig } from "@/config/site";
import { formatPhone } from "@/lib/admin/format";
import { formatPrice } from "@/lib/catalog/format";
import { shownItem, shownItemSelect } from "@/lib/catalog/naming";
import { type InvoiceDoc, invoiceFileName } from "@/lib/invoices/document";
import { prisma } from "@/lib/prisma";
import { formatDay } from "@/lib/quotations/dates";
import { loadQuotationDoc, quotationFileName } from "@/lib/quotations/document";
import { getSalesSettings, getSiteSettings } from "@/lib/settings";
import type { OrderStatus } from "../../../generated/prisma/enums";
import { type MailResult, mailConfigured, sendMail } from "./send";
import {
  absoluteUrl,
  button,
  esc,
  facts,
  heading,
  itemsTable,
  layout,
  paragraph,
  textLines,
} from "./templates";

/** Run email jobs after the response has been sent; failures are logged, never thrown. */
export function sendLater(...jobs: (() => Promise<unknown>)[]) {
  if (!mailConfigured()) return;
  after(async () => {
    const results = await Promise.allSettled(jobs.map((job) => job()));
    for (const r of results)
      if (r.status === "rejected")
        console.error("[mail] background email failed:", r.reason);
  });
}

async function staffRecipients() {
  return (await getSalesSettings()).alertEmails;
}

/* ---------------------------------------------------------------- orders */

const orderInclude = {
  items: { orderBy: { id: "asc" as const }, include: shownItemSelect },
} as const;

function orderTotals(o: {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  vatAmount: number;
  aitAmount: number;
  adjustment: number;
  total: number;
}): [string, string][] {
  return [
    ["Subtotal", formatPrice(o.subtotal)],
    ...(o.discount
      ? [["Discount", `−${formatPrice(o.discount)}`] as [string, string]]
      : []),
    ["Delivery", o.deliveryFee ? formatPrice(o.deliveryFee) : "Free"] as [
      string,
      string,
    ],
    ...(o.vatAmount
      ? [["VAT", formatPrice(o.vatAmount)] as [string, string]]
      : []),
    ...(o.aitAmount
      ? [["AIT", formatPrice(o.aitAmount)] as [string, string]]
      : []),
    ...(o.adjustment
      ? [
          [
            "Adjustment",
            `${o.adjustment < 0 ? "−" : ""}${formatPrice(Math.abs(o.adjustment))}`,
          ] as [string, string],
        ]
      : []),
    ["Total (cash on delivery)", formatPrice(o.total)],
  ];
}

export async function alertNewOrder(orderId: string) {
  const to = await staffRecipients();
  if (!to.length) return;
  const [o, settings] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId }, include: orderInclude }),
    getSiteSettings(),
  ]);
  if (!o) return;
  const link = absoluteUrl(`/admin/orders/${o.id}`);
  const html = layout({
    preheader: `${o.name} · ${formatPrice(o.total)} · ${o.district}`,
    settings,
    forStaff: true,
    body: [
      heading(`New order ${o.number}`),
      facts([
        ["Customer", o.company ? `${o.name}, ${o.company}` : o.name],
        ["Phone", formatPhone(o.phone)],
        ["Email", o.email],
        [
          "Deliver to",
          `${o.address}, ${o.area ? `${o.area}, ` : ""}${o.district}`,
        ],
        ["Area", deliveryAreaLabel(o.deliveryZone)],
        ["Customer note", o.notes],
      ]),
      itemsTable(
        o.items.map((i) => ({
          name: `${i.quantity} × ${shownItem(i)}`,
          detail: i.sku ? `SKU ${i.sku}` : null,
          amount: formatPrice(i.lineTotal),
        })),
        orderTotals(o),
      ),
      button("Open the order", link),
    ].join(""),
  });
  await sendMail({
    to,
    subject: `New order ${o.number}: ${formatPrice(o.total)} from ${o.company || o.name}`,
    html,
    replyTo: o.email ?? undefined,
    text: textLines([
      `New order ${o.number}`,
      `${o.name}${o.company ? `, ${o.company}` : ""} · ${formatPhone(o.phone)}`,
      ...o.items.map((i) => `${i.quantity} × ${shownItem(i)}`),
      `Total ${formatPrice(o.total)}`,
      link,
    ]),
  });
}

export async function emailOrderReceived(orderId: string) {
  const [o, settings] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId }, include: orderInclude }),
    getSiteSettings(),
  ]);
  if (!o?.email) return;
  const track = absoluteUrl(`/track?order=${encodeURIComponent(o.number)}`);
  const html = layout({
    preheader: `We've received order ${o.number} and will call you to confirm it.`,
    settings,
    body: [
      heading("Thank you for your order"),
      paragraph(
        `Hello ${esc(o.name)}, we've received your order <strong>${esc(o.number)}</strong>. We'll call you on ${esc(formatPhone(o.phone))} to confirm it before we send it out.`,
      ),
      itemsTable(
        o.items.map((i) => ({
          name: `${i.quantity} × ${shownItem(i)}`,
          amount: formatPrice(i.lineTotal),
        })),
        orderTotals(o),
      ),
      facts([
        [
          "Deliver to",
          `${o.address}, ${o.area ? `${o.area}, ` : ""}${o.district}`,
        ],
        ["Payment", "Cash on delivery"],
      ]),
      button("Track your order", track),
      paragraph(
        `Questions? Reply to this email or call ${esc(settings.contact.phoneDisplay)}.`,
      ),
    ].join(""),
  });
  await sendMail({
    to: o.email,
    replyTo: settings.contact.email,
    subject: `Order ${o.number} received: ${siteConfig.name}`,
    html,
    text: textLines([
      `Thank you for your order ${o.number}.`,
      "We'll call you to confirm it before we send it out.",
      ...o.items.map((i) => `${i.quantity} × ${shownItem(i)}`),
      `Total ${formatPrice(o.total)} (cash on delivery)`,
      `Track it: ${track}`,
    ]),
  });
}

const statusMessage: Partial<Record<OrderStatus, string>> = {
  CONFIRMED:
    "Your order is confirmed. We're preparing it and will let you know when it's on the way.",
  SHIPPED:
    "Your order is on the way. Please keep the cash ready; the delivery person will call before arriving.",
  DELIVERED:
    "Your order has been delivered. Thank you for buying from us. If anything isn't right, reply to this email.",
  CANCELLED:
    "Your order has been cancelled. If you didn't ask for this, or want to order again, reply to this email or call us.",
};

/** Sent when staff move an order on; only for the statuses above. */
export async function emailOrderStatus(orderId: string) {
  const [o, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      select: {
        number: true,
        name: true,
        email: true,
        status: true,
        total: true,
        quotation: { select: { id: true } },
      },
    }),
    getSiteSettings(),
  ]);
  // Orders from a quotation are invoiced; only website orders are cash on delivery
  const message =
    o?.quotation && o.status === "SHIPPED"
      ? "Your order is on the way. The delivery person will call before arriving."
      : o && statusMessage[o.status];
  if (!o?.email || !message) return;
  const track = absoluteUrl(`/track?order=${encodeURIComponent(o.number)}`);
  const label = orderStatusLabel[o.status];
  await sendMail({
    to: o.email,
    replyTo: settings.contact.email,
    subject: `Order ${o.number}: ${label}`,
    html: layout({
      preheader: message,
      settings,
      body: [
        heading(`Order ${o.number}: ${label}`),
        paragraph(`Hello ${esc(o.name)},`),
        paragraph(esc(message)),
        facts([
          ["Order", o.number],
          [
            "Total",
            `${formatPrice(o.total)}${o.quotation ? "" : " (cash on delivery)"}`,
          ],
        ]),
        o.status === "CANCELLED" ? "" : button("Track your order", track),
      ].join(""),
    }),
    text: textLines([
      `Order ${o.number}: ${label}`,
      message,
      o.status === "CANCELLED" ? null : `Track it: ${track}`,
    ]),
  });
}

/* ---------------------------------------------------------- quote requests */

const leadInclude = {
  items: { orderBy: { id: "asc" as const }, include: shownItemSelect },
} as const;

export async function alertNewLead(leadId: string) {
  const to = await staffRecipients();
  if (!to.length) return;
  const [r, settings] = await Promise.all([
    prisma.quoteRequest.findUnique({
      where: { id: leadId },
      include: leadInclude,
    }),
    getSiteSettings(),
  ]);
  if (!r) return;
  const link = absoluteUrl(`/admin/leads/${r.id}`);
  const what =
    r.items.length === 1
      ? shownItem(r.items[0])
      : r.items.length
        ? `${r.items.length} products`
        : (r.service ?? r.categorySlug ?? "a general enquiry");
  await sendMail({
    to,
    replyTo: r.email ?? undefined,
    subject: `New lead ${r.reference}: ${what}`,
    html: layout({
      preheader: `${r.name}${r.company ? `, ${r.company}` : ""} asked about ${what}`,
      settings,
      forStaff: true,
      body: [
        heading(`New lead ${r.reference}`),
        facts([
          ["Name", r.name],
          ["Company", r.company],
          ["Phone", formatPhone(r.phone)],
          ["Email", r.email],
          ["City", r.city],
          ["Prefers", r.preferredContact.toLowerCase()],
          ["Service", r.service],
          ["Category", r.categorySlug],
          ["Calibration", r.needsCalibration ? "Certificate requested" : null],
          ["Message", r.message],
        ]),
        r.items.length
          ? itemsTable(
              r.items.map((i) => ({
                name: shownItem(i),
                amount: `× ${i.quantity}`,
              })),
            )
          : "",
        button("Open the request", link),
      ].join(""),
    }),
    text: textLines([
      `New lead ${r.reference}`,
      `${r.name}${r.company ? `, ${r.company}` : ""} · ${formatPhone(r.phone)}`,
      ...r.items.map((i) => `${i.quantity} × ${shownItem(i)}`),
      r.message,
      link,
    ]),
  });
}

export async function emailLeadReceived(leadId: string) {
  const [r, settings] = await Promise.all([
    prisma.quoteRequest.findUnique({
      where: { id: leadId },
      include: leadInclude,
    }),
    getSiteSettings(),
  ]);
  if (!r?.email) return;
  await sendMail({
    to: r.email,
    replyTo: settings.contact.email,
    subject: `We've received your request ${r.reference}`,
    html: layout({
      preheader: "Our sales team will send you a price and availability.",
      settings,
      body: [
        heading("Thank you for your request"),
        paragraph(
          `Hello ${esc(r.name)}, we've received your quotation request <strong>${esc(r.reference)}</strong>. Our sales team will get back to you with prices, availability and delivery time.`,
        ),
        r.items.length
          ? itemsTable(
              r.items.map((i) => ({
                name: shownItem(i),
                amount: `× ${i.quantity}`,
              })),
            )
          : "",
        paragraph(
          `Need it sooner? Call or WhatsApp ${esc(settings.contact.phoneDisplay)} and mention ${esc(r.reference)}.`,
        ),
      ].join(""),
    }),
    text: textLines([
      `We've received your quotation request ${r.reference}.`,
      "Our sales team will get back to you with prices, availability and delivery time.",
      ...r.items.map((i) => `${i.quantity} × ${shownItem(i)}`),
      `Call or WhatsApp ${settings.contact.phoneDisplay}.`,
    ]),
  });
}

/* -------------------------------------------------------------- quotations */

/** The customer's link to the quotation. */
export const quotationUrl = (token: string) =>
  absoluteUrl(`/quotation/${token}`);

/**
 * Emails the quotation to the customer with the PDF attached. Called by staff ("Send by
 * email"), so it runs in the request and reports back.
 */
export async function emailQuotation(
  quotationId: string,
  pdf: Buffer,
  message?: string,
): Promise<MailResult> {
  const [q, settings] = await Promise.all([
    loadQuotationDoc({ id: quotationId }),
    getSiteSettings(),
  ]);
  if (!q?.to.email)
    return { ok: false, error: "This quotation has no email address." };
  const link = quotationUrl(q.publicToken);
  return sendMail({
    to: q.to.email,
    replyTo: settings.contact.email,
    subject: `Quotation ${q.number} from ${q.seller.name}`,
    attachments: [
      {
        filename: quotationFileName(q.number),
        content: pdf,
        contentType: "application/pdf",
      },
    ],
    html: layout({
      preheader: `${formatPrice(q.total)}, valid until ${formatDay(q.validUntil)}.`,
      settings,
      body: [
        heading(`Quotation ${q.number}`),
        paragraph(`Dear ${esc(q.to.name)},`),
        paragraph(
          message
            ? esc(message).replace(/\r?\n/g, "<br>")
            : `Thank you for your interest. Please find our quotation attached${q.requestRef ? ` for your request ${esc(q.requestRef)}` : ""}.`,
        ),
        itemsTable(
          q.items.map((i) => ({
            name: `${i.quantity}${i.unit ? ` ${i.unit}` : ""} × ${i.name}`,
            detail:
              [i.model && `Model ${i.model}`, i.brand, i.origin]
                .filter(Boolean)
                .join(" · ") || null,
            amount: formatPrice(i.lineTotal),
          })),
          [["Total", formatPrice(q.total)]],
        ),
        facts([
          ["Valid until", formatDay(q.validUntil)],
          ["Delivery", q.deliveryTime],
          ["Payment", q.paymentTerms],
        ]),
        button("View and accept online", link),
        paragraph(
          `Kind regards,<br>${esc(q.signer?.name ?? "Sales team")}${q.signer?.designation ? `<br>${esc(q.signer.designation)}` : ""}<br>${esc(q.seller.name)} · ${esc(q.seller.phone)}`,
        ),
      ].join(""),
    }),
    text: textLines([
      `Dear ${q.to.name},`,
      message ||
        "Thank you for your interest. Please find our quotation attached.",
      `Quotation ${q.number}: ${formatPrice(q.total)}, valid until ${formatDay(q.validUntil)}.`,
      `View and accept online: ${link}`,
      "",
      `${q.preparedBy ?? "Sales team"}, ${q.seller.name}`,
    ]),
  });
}

/* ---------------------------------------------------------------- invoices */

/** The customer's link to the invoice PDF. */
export const invoiceUrl = (token: string) => absoluteUrl(`/invoice/${token}`);

/** Emails the invoice to the customer with the PDF attached (staff "Send by email"). */
export async function emailInvoice(
  inv: InvoiceDoc,
  pdf: Buffer,
  message?: string,
): Promise<MailResult> {
  if (!inv.to.email)
    return { ok: false, error: "This invoice has no email address." };
  const settings = await getSiteSettings();
  const link = invoiceUrl(inv.publicToken);
  const due = inv.balance > 0;
  return sendMail({
    to: inv.to.email,
    replyTo: settings.contact.email,
    subject: `Invoice ${inv.number} from ${inv.seller.name}`,
    attachments: [
      {
        filename: invoiceFileName(inv.number),
        content: pdf,
        contentType: "application/pdf",
      },
    ],
    html: layout({
      preheader: due
        ? `${formatPrice(inv.balance)} due by ${formatDay(inv.dueDate)}.`
        : `${formatPrice(inv.total)}, paid in full.`,
      settings,
      body: [
        heading(`Invoice ${inv.number}`),
        paragraph(`Dear ${esc(inv.to.name)},`),
        paragraph(
          message
            ? esc(message).replace(/\r?\n/g, "<br>")
            : "Thank you for your business. Please find our invoice attached.",
        ),
        itemsTable(
          inv.items.map((i) => ({
            name: `${i.quantity}${i.unit ? ` ${i.unit}` : ""} × ${i.name}`,
            detail:
              [i.model && `Model ${i.model}`, i.brand, i.origin]
                .filter(Boolean)
                .join(" · ") || null,
            amount: formatPrice(i.lineTotal),
          })),
          [
            ["Total", formatPrice(inv.total)],
            ...(inv.amountPaid
              ? ([["Balance due", formatPrice(inv.balance)]] as [
                  string,
                  string,
                ][])
              : []),
          ],
        ),
        facts([
          ["Invoice date", formatDay(inv.invoiceDate)],
          ["Due date", formatDay(inv.dueDate)],
          ["Order number", inv.orderNumber],
        ]),
        button("Download the invoice", link),
        paragraph(
          `Kind regards,<br>${esc(inv.signer?.name ?? "Accounts team")}${inv.signer?.designation ? `<br>${esc(inv.signer.designation)}` : ""}<br>${esc(inv.seller.name)} · ${esc(inv.seller.phone)}`,
        ),
      ].join(""),
    }),
    text: textLines([
      `Dear ${inv.to.name},`,
      message ||
        "Thank you for your business. Please find our invoice attached.",
      `Invoice ${inv.number}: ${formatPrice(inv.total)}${inv.amountPaid ? `, balance due ${formatPrice(inv.balance)}` : ""}, due ${formatDay(inv.dueDate)}.`,
      `Download: ${link}`,
      "",
      `${inv.signer?.name ?? "Accounts team"}, ${inv.seller.name}`,
    ]),
  });
}

export async function alertQuotationAccepted(quotationId: string) {
  const to = await staffRecipients();
  if (!to.length) return;
  const [q, settings] = await Promise.all([
    prisma.quotation.findUnique({
      where: { id: quotationId },
      select: {
        id: true,
        number: true,
        name: true,
        company: true,
        phone: true,
        total: true,
        acceptNote: true,
      },
    }),
    getSiteSettings(),
  ]);
  if (!q) return;
  const link = absoluteUrl(`/admin/quotations/${q.id}`);
  await sendMail({
    to,
    subject: `Quotation ${q.number} accepted by ${q.company || q.name}`,
    html: layout({
      preheader: `${formatPrice(q.total)}. Receive their PO in the back office.`,
      settings,
      forStaff: true,
      body: [
        heading(`Quotation ${q.number} accepted`),
        paragraph(
          `${esc(q.company || q.name)} accepted the quotation online. Ask for their PO, then receive it in the back office to create the sales order.`,
        ),
        facts([
          ["Customer", q.company ? `${q.name}, ${q.company}` : q.name],
          ["Phone", formatPhone(q.phone)],
          ["Total", formatPrice(q.total)],
          ["Their note", q.acceptNote],
        ]),
        button("Open the quotation", link),
      ].join(""),
    }),
    text: textLines([
      `Quotation ${q.number} accepted by ${q.company || q.name}.`,
      `Phone ${formatPhone(q.phone)} · Total ${formatPrice(q.total)}`,
      q.acceptNote ? `Their note: ${q.acceptNote}` : null,
      link,
    ]),
  });
}

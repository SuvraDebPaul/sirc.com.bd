// src/lib/admin/format.ts
// Dates in Bangladesh time and contact links for the back office.
import { siteConfig } from "@/config/site";
import { formatPrice } from "@/lib/catalog/format";
import { invoiceDue } from "@/lib/invoices/terms";
import { dayOf, formatDay, formatDhakaDay } from "@/lib/quotations/dates";
import { equipmentName, type RepairStage } from "@/lib/repairs/repairs";

const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateOnly = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
});

export const formatDateTime = (d: Date) => dateTime.format(d);

/** "5 min ago", "3 h ago", "yesterday", else "12 Nov". */
export function formatAgo(d: Date, now = Date.now()) {
  const mins = Math.round((now - d.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  if (hours < 48) return "yesterday";
  return dateOnly.format(d);
}

/** How a WhatsApp message to a customer starts. */
export const greeting = (name: string, sender?: string) =>
  `Dear ${name}, this is ${sender ? `${sender} from ` : ""}${siteConfig.name}.`;

/** The message ready on a customer: a gentle reminder when invoices are past their date. */
export const customerMessage = (
  c: { name: string; overdue: number; overdueInvoices: number },
  sender?: string,
) =>
  c.overdue > 0
    ? `${greeting(c.name, sender)} A gentle reminder that ${formatPrice(c.overdue)} on ${
        c.overdueInvoices === 1 ? "an invoice" : `${c.overdueInvoices} invoices`
      } is past its due date.`
    : greeting(c.name, sender);

/** The message ready on a lead. */
export const leadMessage = (
  lead: { name: string; reference: string },
  sender?: string,
) =>
  `${greeting(lead.name, sender)} We're writing about your quotation request ${lead.reference}.`;

/** The message ready on an order. */
export const orderMessage = (
  o: { name: string; number: string; status: string },
  sender?: string,
) =>
  `${greeting(o.name, sender)} ${
    o.status === "PENDING"
      ? `We'd like to confirm your order ${o.number}.`
      : `We're writing about your order ${o.number}.`
  }`;

/** The message ready on a warranty certificate. */
export const warrantyMessage = (
  w: { name: string; number: string; productName: string; endDate: string },
  sender?: string,
) =>
  `${greeting(w.name, sender)} Here is your warranty certificate ${w.number} for ${w.productName}, valid until ${formatDay(w.endDate)}.`;

/** The message ready on a repair job: where it stands. */
export function repairMessage(
  r: {
    name: string;
    number: string;
    stage: RepairStage;
    outcome: "REPAIRED" | "NOT_REPAIRED" | null;
    productName: string;
    brand: string | null;
    model: string | null;
    quotation: { number: string } | null;
  },
  sender?: string,
) {
  const it = `your ${equipmentName(r)} (repair job ${r.number})`;
  const news = {
    CHECK: `We have received ${it}. We'll check it and tell you the price before we repair anything.`,
    QUOTE: `We have checked ${it} and are preparing the price for you.`,
    ANSWER: `We sent you quotation ${r.quotation?.number} for repairing ${it}. Shall we go ahead?`,
    REPAIR: `We are working on ${it}.`,
    DECLINED: `As you don't want the repair, ${it} is ready for you to collect.`,
    READY:
      r.outcome === "REPAIRED"
        ? `Good news: ${it} is repaired and ready.`
        : `We couldn't repair ${it}. It is ready for you to collect.`,
    RETURNED: `We're writing about ${it}.`,
  }[r.stage];
  return `${greeting(r.name, sender)} ${news}`;
}

/** The message ready on a delivery challan. */
export function deliveryMessage(
  d: {
    name: string;
    status: string;
    /** Null for equipment going back after repair. */
    orderNumber: string | null;
    method: string | null;
    trackingRef: string | null;
  },
  sender?: string,
) {
  const hello = greeting(d.name, sender);
  const it = d.orderNumber ? `order ${d.orderNumber}` : "equipment";
  if (d.status === "DRAFT")
    return `${hello} We're getting your ${it} ready for delivery.`;
  if (d.status === "DISPATCHED")
    return `${hello} Your ${it} is on its way${
      d.method ? ` (${d.method})` : ""
    }${d.trackingRef ? `, reference ${d.trackingRef}` : ""}. Please let us know when it arrives.`;
  if (d.status === "DELIVERED")
    return `${hello} Your ${it} has been delivered. Please let us know if anything is missing.`;
  return `${hello} We're writing about your ${it}.`;
}

/** The message ready on an invoice: a gentle reminder while money is owed. */
export function invoiceMessage(
  i: {
    name: string;
    number: string;
    status: string;
    invoiceDate: Date;
    dueDate: Date;
    total: number;
    credited: number;
    amountPaid: number;
  },
  today: string,
  sender?: string,
) {
  const hello = greeting(i.name, sender);
  if (i.status !== "SENT" && i.status !== "PARTIALLY_PAID")
    return `${hello} We're writing about invoice ${i.number}.`;
  const due = dayOf(i.dueDate);
  return `${hello} A gentle reminder about invoice ${i.number} of ${formatDay(i.invoiceDate)}: ${formatPrice(invoiceDue(i))} ${due < today ? "was" : "is"} due on ${formatDay(due)}. If you've already paid, please let us know.`;
}

/** The message ready on a payment received. */
export const paymentMessage = (
  p: { name: string; number: string; amount: number; date: Date | string },
  sender?: string,
) =>
  `${greeting(p.name, sender)} Thank you, we've received your payment of ${formatPrice(p.amount)} on ${formatDay(p.date)}. The money receipt number is ${p.number}.`;

/** The message ready on a credit note to a customer. */
export const creditMessage = (
  c: { name: string; number: string; total: number; against: string },
  sender?: string,
) =>
  `${greeting(c.name, sender)} We've made credit note ${c.number} of ${formatPrice(c.total)} for invoice ${c.against}.`;

/** The message ready on a refund to a customer. */
export const refundMessage = (
  r: {
    name: string;
    amount: number;
    date: Date | string;
    mode: string;
    reference: string | null;
  },
  sender?: string,
) =>
  `${greeting(r.name, sender)} We paid back ${formatPrice(r.amount)} on ${formatDay(r.date)} (${r.mode}${r.reference ? `, reference ${r.reference}` : ""}). Please let us know when you have it.`;

/** The message ready on a payment to a supplier. `amount` is written out: "USD 1,200.00". */
export const supplierPaymentMessage = (
  p: {
    name: string;
    amount: string;
    date: Date | string;
    mode: string;
    reference: string | null;
    /** The purchase orders it's for. */
    paid: string[];
  },
  sender?: string,
) =>
  `${greeting(p.name, sender)} We paid you ${p.amount} on ${formatDay(p.date)} (${p.mode}${p.reference ? `, reference ${p.reference}` : ""})${p.paid.length ? ` for ${p.paid.join(", ")}` : ""}. Please confirm when you have it.`;

/** The message ready on a purchase the supplier has. */
export const purchaseMessage = (
  p: { name: string; number: string; orderDate: Date | string; status: string },
  sender?: string,
) =>
  `${greeting(p.name, sender)} We're writing about our purchase order ${p.number} of ${formatDay(p.orderDate)}.${
    p.status === "ORDERED"
      ? " Could you let us know when the goods will be ready?"
      : ""
  }`;

/** The message ready on a quotation the customer has. */
export function quotationMessage(
  q: { name: string; number: string; sentAt: Date | null; quoteDate: Date },
  stage: string,
  sender?: string,
) {
  const hello = greeting(q.name, sender);
  if (stage === "ACCEPTED")
    return `${hello} Thank you for accepting our quotation ${q.number}. We'd like to arrange the next steps with you.`;
  if (stage === "SENT" || stage === "EXPIRED")
    return `${hello} We sent you quotation ${q.number} on ${q.sentAt ? formatDhakaDay(q.sentAt) : formatDay(q.quoteDate)}. Have you had a chance to look at it? We're happy to answer any questions.`;
  return `${hello} We're writing about your quotation ${q.number}.`;
}

/** wa.me wants digits only, with the country code: 01712-345678 gets its 88. */
export const whatsappTo = (phone: string, message?: string) =>
  `https://wa.me/${phone.replace(/\D/g, "").replace(/^(?=01\d{9}$)/, "88")}${
    message ? `?text=${encodeURIComponent(message)}` : ""
  }`;

/** +8801712345678 → 01712-345678 for display. */
export function formatPhone(phone: string) {
  const bd = phone.match(/^\+88(01\d{3})(\d{6})$/);
  return bd ? `${bd[1]}-${bd[2]}` : phone;
}

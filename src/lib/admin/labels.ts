// src/lib/admin/labels.ts
// Names, colours and allowed moves for order and lead statuses in the back office.
// Plain module (no server-only) so client forms can use the same lists.
import { formatPrice } from "@/lib/catalog/format";
import type { MoveKind } from "@/lib/money/moves";
import type {
  ContactPreference,
  DeliveryStatus,
  InvoiceStatus,
  LeadKind,
  LeadSource,
  LeadStatus,
  OrderStatus,
  PriceMode,
  ProductStatus,
  PurchaseStatus,
  QuotationStatus,
  StockStatus,
} from "../../../generated/prisma/enums";
import { dhakaToday, isExpired } from "../quotations/dates";

export const orderStatuses: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

/** Staff-facing names (the customer sees config/commerce.ts orderStatusLabel). */
export const orderStatusName: Record<OrderStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/** How far an order is billed: a filter on the orders list. */
export const orderBillings = ["none", "due", "paid"] as const;
export type OrderBilling = (typeof orderBillings)[number];

export const orderBillingName: Record<OrderBilling, string> = {
  none: "Not invoiced",
  due: "Payment due",
  paid: "Paid",
};

/** Where an order can go next. Delivered is final; a cancelled order can be reopened. */
export const orderNext: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "PENDING", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: ["PENDING"],
};

export const leadStatuses: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUOTED",
  "WON",
  "LOST",
  "SPAM",
];

export const leadStatusName: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUOTED: "Quoted",
  WON: "Won",
  LOST: "Lost",
  SPAM: "Spam",
};

export const leadKindName: Record<LeadKind, string> = {
  PRODUCT: "Products",
  CATEGORY: "Category",
  SERVICE: "Service",
  GENERAL: "General",
};

/** Where a lead came from. Staff pick from the manual ones; WEBSITE is set by the site. */
export const leadSourceName: Record<LeadSource, string> = {
  WEBSITE: "Website",
  PHONE: "Phone call",
  WHATSAPP: "WhatsApp",
  EMAIL: "Email",
  WALK_IN: "Walk-in",
  COLD_VISIT: "Cold visit",
  REFERRAL: "Referral",
  EXHIBITION: "Exhibition / event",
  OTHER: "Other",
};

export const manualLeadSources: Exclude<LeadSource, "WEBSITE">[] = [
  "PHONE",
  "WHATSAPP",
  "EMAIL",
  "WALK_IN",
  "COLD_VISIT",
  "REFERRAL",
  "EXHIBITION",
  "OTHER",
];

export const leadSources: LeadSource[] = ["WEBSITE", ...manualLeadSources];

export const contactPreferenceName: Record<ContactPreference, string> = {
  WHATSAPP: "WhatsApp",
  PHONE: "Phone call",
  EMAIL: "Email",
};

type Tone = "blue" | "amber" | "violet" | "green" | "red" | "gray";

export const quotationStatuses: QuotationStatus[] = [
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "DECLINED",
  "INVOICED",
];

/** "Expired" isn't stored: it's a sent quotation past its last valid day. */
export type QuotationState = QuotationStatus | "EXPIRED";

/** The status to show: a sent quotation past its last valid day reads "Expired". */
export const quotationState = (
  status: QuotationStatus,
  validUntil: Date | string,
): QuotationState =>
  status === "SENT" && isExpired(validUntil) ? "EXPIRED" : status;

export const quotationStatusName: Record<QuotationState, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  INVOICED: "Invoiced",
  EXPIRED: "Expired",
};

/** Where a quotation stands on the list; one turned into a sales order reads "Ordered". */
export type QuotationStage = QuotationState | "ORDERED";

export const quotationStages: QuotationStage[] = [
  "DRAFT",
  "SENT",
  "EXPIRED",
  "ACCEPTED",
  "INVOICED",
  "ORDERED",
  "DECLINED",
];

export const quotationStage = (q: {
  status: QuotationStatus;
  validUntil: Date | string;
  orderId: string | null;
}): QuotationStage =>
  q.orderId ? "ORDERED" : quotationState(q.status, q.validUntil);

export const quotationStageName: Record<QuotationStage, string> = {
  ...quotationStatusName,
  ORDERED: "Ordered",
};

/* ------------------------------------------------------------- invoices */

export const invoiceStatuses: InvoiceStatus[] = [
  "DRAFT",
  "SENT",
  "PARTIALLY_PAID",
  "PAID",
  "VOID",
];

/** "Overdue" isn't stored: a sent or part-paid invoice past its due date. */
export type InvoiceState = InvoiceStatus | "OVERDUE";

export const invoiceState = (
  status: InvoiceStatus,
  dueDate: Date | string,
): InvoiceState =>
  (status === "SENT" || status === "PARTIALLY_PAID") && isExpired(dueDate)
    ? "OVERDUE"
    : status;

export const invoiceStatusName: Record<InvoiceState, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  PARTIALLY_PAID: "Partly paid",
  PAID: "Paid",
  VOID: "Void",
  OVERDUE: "Overdue",
};

/** Money falling due soon: a filter on the invoices list, in days from today. */
export const invoiceDues = ["0", "7", "30"] as const;
export type InvoiceDue = (typeof invoiceDues)[number];

export const invoiceDueName: Record<InvoiceDue, string> = {
  "0": "Due today",
  "7": "Due in 7 days",
  "30": "Due in 30 days",
};

/* ------------------------------------------------------------ customers */

/** Where a customer stands: money first, then whether they've bought. */
export function customerState(c: {
  overdue: number;
  due: number;
  advance: number;
  orderCount: number;
}): { label: string; tone: Tone } {
  if (c.overdue > 0)
    return { label: `${formatPrice(c.overdue)} overdue`, tone: "red" };
  if (c.due > 0) return { label: `${formatPrice(c.due)} to pay`, tone: "blue" };
  if (c.advance > 0)
    return { label: `${formatPrice(c.advance)} advance`, tone: "amber" };
  if (!c.orderCount) return { label: "No order yet", tone: "gray" };
  return {
    label: c.orderCount > 1 ? "Repeat customer" : "Ordered once",
    tone: "green",
  };
}

/* ------------------------------------------------------------- payments */

/** When a payment came in: a filter on the payments list. */
export const paymentTimes = ["month", "last", "year"] as const;
export type PaymentTime = (typeof paymentTimes)[number];

export const paymentTimeName: Record<PaymentTime, string> = {
  month: "This month",
  last: "Last month",
  year: "This year",
};

/** The dates it covers, as a database filter. */
export function paymentDates(when: PaymentTime): { gte: Date; lt?: Date } {
  const [y, m] = dhakaToday().split("-").map(Number);
  if (when === "year") return { gte: new Date(Date.UTC(y, 0, 1)) };
  const month = new Date(Date.UTC(y, m - 1, 1));
  return when === "month"
    ? { gte: month }
    : { gte: new Date(Date.UTC(y, m - 2, 1)), lt: month };
}

/** What became of the money: still an advance, on invoices, or paid back. */
export function paymentState(p: {
  unused: number;
  allocations: unknown[];
  refunded: boolean;
}): { label: string; tone: Tone } {
  if (p.unused > 0)
    return { label: `${formatPrice(p.unused)} advance`, tone: "amber" };
  if (!p.refunded) return { label: "On invoices", tone: "green" };
  return {
    label: p.allocations.length ? "Used and refunded" : "Refunded",
    tone: "gray",
  };
}

/* ----------------------------------------------------------- deliveries */

export const deliveryStatuses: DeliveryStatus[] = [
  "DRAFT",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
];

export const deliveryStatusName: Record<DeliveryStatus, string> = {
  DRAFT: "Draft",
  DISPATCHED: "Dispatched",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/* ------------------------------------------------------------ purchases */

export const purchaseStatuses: PurchaseStatus[] = [
  "DRAFT",
  "ORDERED",
  "RECEIVED",
  "CANCELLED",
];

export const purchaseStatusName: Record<PurchaseStatus, string> = {
  DRAFT: "Draft",
  ORDERED: "Ordered",
  RECEIVED: "Received",
  CANCELLED: "Cancelled",
};

/** A supplier is owed once the goods or their bill are here; before that it's an advance. */
export const purchaseIsPayable = (p: {
  status: PurchaseStatus;
  billNumber: string | null;
}) =>
  p.status === "RECEIVED" || (p.status === "ORDERED" && Boolean(p.billNumber));

/** What an expense was for: a running cost, an import cost of a purchase, or one deal. */
export const expenseKinds = ["business", "import", "deal"] as const;
export type ExpenseKind = (typeof expenseKinds)[number];

export const expenseKindName: Record<ExpenseKind, string> = {
  business: "Running costs",
  import: "Import costs",
  deal: "Sales orders",
};

export const expenseState = (e: {
  purchase: unknown;
  order: unknown;
}): { label: string; tone: Tone } =>
  e.purchase
    ? { label: "Import cost", tone: "violet" }
    : e.order
      ? { label: "Sales order cost", tone: "blue" }
      : { label: "Running cost", tone: "gray" };

/** Payment terms to pick from: days to pay, or -1 / -2 for the end of this / next month. */
export type PaymentTerm = { days: number; label: string };

/** Used until the list in Settings is changed. */
export const defaultPaymentTerms: PaymentTerm[] = [
  { days: 0, label: "Due on receipt" },
  { days: 7, label: "Net 7" },
  { days: 15, label: "Net 15" },
  { days: 30, label: "Net 30" },
  { days: 45, label: "Net 45" },
  { days: 60, label: "Net 60" },
  { days: 90, label: "Net 90" },
  { days: -1, label: "Due end of the month" },
  { days: -2, label: "Due end of next month" },
];

/** As it prints: from the list in Settings, or "Net 10" for other numbers of days. */
export const paymentTermName = (days: number, terms: PaymentTerm[]) =>
  [...terms, ...defaultPaymentTerms].find((t) => t.days === days)?.label ??
  `Net ${days}`;

export const statusTone: Record<
  | OrderStatus
  | LeadStatus
  | ProductStatus
  | QuotationState
  | InvoiceState
  | DeliveryStatus
  | PurchaseStatus,
  Tone
> = {
  ORDERED: "blue",
  RECEIVED: "green",
  DISPATCHED: "violet",
  INVOICED: "violet",
  PARTIALLY_PAID: "violet",
  PAID: "green",
  VOID: "gray",
  OVERDUE: "red",
  SENT: "blue",
  ACCEPTED: "green",
  DECLINED: "gray",
  EXPIRED: "gray",
  PENDING: "amber",
  CONFIRMED: "blue",
  SHIPPED: "violet",
  DELIVERED: "green",
  CANCELLED: "gray",
  NEW: "amber",
  CONTACTED: "blue",
  QUOTED: "violet",
  WON: "green",
  LOST: "gray",
  SPAM: "red",
  ACTIVE: "green",
  DRAFT: "amber",
  ARCHIVED: "gray",
};

export const toneClass: Record<Tone, string> = {
  blue: "bg-sky-600/10 text-sky-800",
  amber: "bg-amber-500/15 text-amber-800",
  violet: "bg-violet-600/10 text-violet-800",
  green: "bg-emerald-600/10 text-emerald-800",
  red: "bg-red-600/10 text-red-700",
  gray: "bg-foreground/[0.06] text-muted-foreground",
};

/** The colour of a transfer or other money on its list. */
export const moveTone: Record<MoveKind, Tone> = {
  TRANSFER: "blue",
  OWNER_IN: "green",
  OWNER_OUT: "amber",
  LOAN_IN: "violet",
  LOAN_OUT: "violet",
  TAX_PAID: "amber",
  OTHER_IN: "green",
  ASSET_BOUGHT: "amber",
  ASSET_SOLD: "green",
  ASSET_WORN: "gray",
};

/* -------------------------------------------------------------- products */

export const productStatuses: ProductStatus[] = ["ACTIVE", "DRAFT", "ARCHIVED"];

export const productStatusName: Record<ProductStatus, string> = {
  ACTIVE: "Published",
  DRAFT: "Draft",
  ARCHIVED: "Archived",
};

export const stockStatuses: StockStatus[] = [
  "IN_STOCK",
  "ON_ORDER",
  "OUT_OF_STOCK",
];

export const stockStatusName: Record<StockStatus, string> = {
  IN_STOCK: "In stock",
  ON_ORDER: "On order",
  OUT_OF_STOCK: "Out of stock",
};

export const priceModeName: Record<PriceMode, string> = {
  FIXED: "Fixed price",
  QUOTE: "Price on request",
};

/**
 * Drafts and sent quotations can be edited, and accepted ones until they're ordered or
 * invoiced: customers often change items in their PO.
 */
export const quotationEditable = (q: {
  status: QuotationStatus;
  orderId: string | null;
  _count: { invoices: number };
}) =>
  !q.orderId &&
  !q._count.invoices &&
  (q.status === "DRAFT" || q.status === "SENT" || q.status === "ACCEPTED");

/** An order is what a quotation is for, so "Ordered" is green here. */
export const quotationStageTone: Record<QuotationStage, Tone> = {
  DRAFT: statusTone.DRAFT,
  SENT: statusTone.SENT,
  EXPIRED: statusTone.EXPIRED,
  ACCEPTED: statusTone.ACCEPTED,
  INVOICED: statusTone.INVOICED,
  DECLINED: statusTone.DECLINED,
  ORDERED: "green",
};

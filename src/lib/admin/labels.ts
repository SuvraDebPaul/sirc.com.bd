// src/lib/admin/labels.ts
// Names, colours and allowed moves for order and lead statuses in the back office.
// Plain module (no server-only) so client forms can use the same lists.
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
import { isExpired } from "../quotations/dates";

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

/** Payment terms: days to pay, or -1 / -2 for the end of this / next month. */
export const paymentTermOptions: [number, string][] = [
  [0, "Due on receipt"],
  [7, "Net 7"],
  [15, "Net 15"],
  [30, "Net 30"],
  [45, "Net 45"],
  [60, "Net 60"],
  [90, "Net 90"],
  [-1, "Due end of the month"],
  [-2, "Due end of next month"],
];

export const paymentTermName = (days: number) =>
  paymentTermOptions.find(([d]) => d === days)?.[1] ?? `Net ${days}`;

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
  blue: "bg-sky-50 text-sky-700 ring-sky-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/25",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/20",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/20",
  gray: "bg-muted text-muted-foreground ring-border",
};

/* -------------------------------------------------------------- products */

export const productStatuses: ProductStatus[] = ["ACTIVE", "DRAFT", "ARCHIVED"];

export const productStatusName: Record<ProductStatus, string> = {
  ACTIVE: "Published",
  DRAFT: "Draft",
  ARCHIVED: "Archived",
};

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

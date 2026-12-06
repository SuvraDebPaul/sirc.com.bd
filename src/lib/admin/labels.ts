// src/lib/admin/labels.ts
// Names, colours and allowed moves for order and lead statuses in the back office.
// Plain module (no server-only) so client forms can use the same lists.
import type {
  ContactPreference,
  LeadKind,
  LeadStatus,
  OrderStatus,
  PriceMode,
  ProductStatus,
  StockStatus,
} from "../../../generated/prisma/enums";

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

export const contactPreferenceName: Record<ContactPreference, string> = {
  WHATSAPP: "WhatsApp",
  PHONE: "Phone call",
  EMAIL: "Email",
};

type Tone = "blue" | "amber" | "violet" | "green" | "red" | "gray";

export const statusTone: Record<
  OrderStatus | LeadStatus | ProductStatus,
  Tone
> = {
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

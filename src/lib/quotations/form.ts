// src/lib/quotations/form.ts
// What the quotation editor works with. Plain types and helpers, safe in client code.
import type { PaymentTerm } from "@/lib/invoices/terms";
import type { QuoteContact } from "./contacts";

export type QuotationLineInput = {
  /** Stable key for the editor's list (not stored). */
  key: string;
  productId: string | null;
  name: string;
  imageUrl: string;
  /** One point per line. */
  highlights: string;
  /** One item per line. */
  inTheBox: string;
  model: string;
  brand: string;
  origin: string;
  /** Anything else, e.g. "Problem: …". */
  details: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  /** Whether VAT and AIT apply to this line. */
  taxable: boolean;
  /** Catalogue price when the line was added, shown as a hint. */
  listPrice: number | null;
  /** What the product itself has, to offer saving something else to it. */
  stored: { model: string; origin: string } | null;
  /** Save the model and country to the product too. Unset: only where it has none. */
  keepDetails?: boolean;
  /** Make the unit price the product's price on the website. */
  keepPrice?: boolean;
};

/** The model and country on a line that its product doesn't have. */
export const newDetails = (l: QuotationLineInput) =>
  l.productId && l.stored
    ? (["model", "origin"] as const).filter(
        (k) => l[k].trim() && l[k].trim() !== l.stored?.[k],
      )
    : [];
export const keepsDetails = (l: QuotationLineInput) => {
  const fresh = newDetails(l);
  return (
    fresh.length > 0 && (l.keepDetails ?? fresh.every((k) => !l.stored?.[k]))
  );
};
/** The unit price could be the product's on the website. */
export const isNewPrice = (l: QuotationLineInput) =>
  Boolean(l.productId && l.unitPrice && l.unitPrice !== l.listPrice);

/** The parts of a line filled in from a catalogue product. */
export type ProductLineFields = Pick<
  QuotationLineInput,
  "imageUrl" | "highlights" | "inTheBox" | "model" | "brand" | "origin"
>;

export type QuotationFormValues = {
  /** Set when editing. */
  id: string | null;
  number: string | null;
  status: "DRAFT" | "SENT" | "PARTIALLY_PAID" | null;
  quoteRequestId: string | null;
  requestRef: string | null;
  /** New ones for equipment in for repair: the jobs it's the price for. */
  repairs?: { id: string; number: string }[];
  /** The customer it's for, when picked or already saved; else saving links by phone. */
  customer: { id: string; label: string } | null;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  /** "Kind attention": the contact person at the company. */
  attention: string;
  /** The customer's people: main contact first (not saved here). */
  contacts: QuoteContact[];
  subject: string;
  /** The customer's own reference (tender, enquiry or PO number). */
  reference: string;
  /** YYYY-MM-DD, the date printed on the quotation. */
  quoteDate: string;
  lines: QuotationLineInput[];
  /** In taka; ignored when discountPercent is set. */
  discount: number;
  discountPercent: number | null;
  deliveryFee: number;
  adjustment: number;
  adjustmentLabel: string;
  vatPercent: number;
  aitPercent: number;
  /** YYYY-MM-DD */
  validUntil: string;
  deliveryTime: string;
  warranty: string;
  paymentTerms: string;
  notes: string;
  terms: string;
  signedById: string | null;
  /** Ready-made choices from Settings (not saved). */
  choices: QuoteChoices;
  /** Set when the editor is editing an invoice instead of a quotation. */
  invoice?: InvoiceFields;
};

/** The invoice-only fields of the editor. */
export type InvoiceFields = {
  /** YYYY-MM-DD */
  invoiceDate: string;
  /** Days to pay; -1 end of the month, -2 end of next month. */
  termDays: number;
  /** YYYY-MM-DD; follows the date and terms until changed by hand. */
  dueDate: string;
  /** "Order Number": our quotation number or the customer's PO. */
  orderNumber: string;
  quotationId: string | null;
  orderId: string | null;
  /** Already paid (editing a part-paid invoice): the total can't go below it. */
  amountPaid: number;
};

/** Delivery time, warranty and payment choices offered in the editor (from Settings). */
export type QuoteChoices = {
  delivery: string[];
  warranty: string[];
  payment: string[];
  /** Invoices: when they're due. */
  terms: PaymentTerm[];
};

/** A customer found by the editor's customer picker. */
export type QuoteCustomerHit = {
  id: string;
  /** Company, or the person's name for individuals. */
  label: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  /** Main contact first. */
  contacts: QuoteContact[];
  /** Their payment terms (days; -1/-2 end of this/next month). */
  paymentTermDays: number;
};

/** Someone who can sign the quotation. */
export type QuoteSigner = {
  id: string;
  name: string;
  designation: string | null;
};

/** A product found by the editor's search. */
export type QuoteProductHit = ProductLineFields & {
  id: string;
  name: string;
  price: number | null;
  sku: string | null;
};

/** What a catalogue product fills in on a quotation line (all editable afterwards). */
export function productLineFields(p: {
  model?: string | null;
  brand?: { name: string } | null;
  features?: string[];
  includes?: string[];
  countryOfOrigin?: string | null;
  images?: { url: string }[];
}): ProductLineFields {
  return {
    imageUrl: p.images?.[0]?.url ?? "",
    highlights: (p.features ?? []).join("\n"),
    inTheBox: (p.includes ?? []).join("\n"),
    model: p.model ?? "",
    brand: p.brand?.name ?? "",
    origin: p.countryOfOrigin ?? "",
  };
}

export type ProductOnLine = {
  price: number | null;
  model: string | null;
  countryOfOrigin: string | null;
};

/** What a line keeps about its product, next to what's typed on it. */
export const productOnLine = (
  p: ProductOnLine | null | undefined,
): Pick<QuotationLineInput, "listPrice" | "stored"> => ({
  listPrice: p?.price ?? null,
  stored: p ? { model: p.model ?? "", origin: p.countryOfOrigin ?? "" } : null,
});

/** Prisma select for productOnLine. */
export const productOnLineSelect = {
  price: true,
  model: true,
  countryOfOrigin: true,
} as const;

/** Prisma select for productLineFields. */
export const productLineSelect = {
  model: true,
  features: true,
  includes: true,
  countryOfOrigin: true,
  brand: { select: { name: true } },
  images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
} as const;

/**
 * A small JPEG of a Cloudinary image for the PDF (which can't read WebP), padded square
 * on white. Other addresses are used as they are if the PDF can read them, else null:
 * no photo is better than an empty box.
 */
export function pdfThumbUrl(url: string | null) {
  if (!url) return null;
  if (!/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url))
    return /\.(jpe?g|png)(\?.*)?$/i.test(url) ? url : null;
  return url
    .replace(
      "/image/upload/",
      "/image/upload/c_pad,w_160,h_160,b_white,f_jpg,q_80/",
    )
    .replace(/\.(webp|png|avif|gif)(\?.*)?$/i, ".jpg");
}

export const MAX_QUOTE_LINES = 60;

/** A line with nothing on it yet. */
export const emptyLineWith = (key: string): QuotationLineInput => ({
  key,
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
  stored: null,
});

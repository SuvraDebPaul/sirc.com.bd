// src/lib/customer-po/po.ts
// A customer's purchase order as other documents mention it. It's stored once, against the
// quotation; the order, challans, invoices and receipts reach it through that quotation.
// Safe for client code.
import { dayOf, formatDay } from "@/lib/quotations/dates";

export type PoRef = {
  id: string;
  /** The customer's own PO number. */
  number: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** Name of the uploaded copy, if there is one. */
  fileName: string | null;
};

/** Prisma select matching toPo(). */
export const poSelect = {
  select: { id: true, number: true, date: true, fileName: true },
} as const;

export const toPo = (
  po:
    | { id: string; number: string; date: Date; fileName: string | null }
    | null
    | undefined,
): PoRef | null =>
  po
    ? {
        id: po.id,
        number: po.number,
        date: dayOf(po.date),
        fileName: po.fileName,
      }
    : null;

/** "PO-1123, dated 12 Dec 2026" */
export const poLabel = (po: PoRef) =>
  `${po.number}, dated ${formatDay(po.date)}`;

export const poFileHref = (id: string) => `/admin/purchase-orders/${id}/file`;

/** Formats accepted for the uploaded copy, and how they're served. */
export const poFileTypes: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** An uploaded file, before it's saved on the PO. */
export type PoFile = { publicId: string; format: string; name: string };

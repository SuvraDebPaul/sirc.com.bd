// src/lib/admin/po-input.ts
// Reading and checking the purchase order fields, shared by "Receive PO" and the PO editor.
import "server-only";
import { z } from "zod";
import { poFileTypes } from "@/lib/customer-po/po";
import { UPLOAD_FOLDERS } from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { type DocSaveState, dayField } from "./document-input";

const fileSchema = z.object({
  // Only files uploaded with one of our own tickets
  publicId: z
    .string()
    .max(200)
    .refine(
      (id) =>
        id.startsWith(`${UPLOAD_FOLDERS.purchaseOrders}/`) &&
        /^[a-z0-9/-]+$/.test(id),
    ),
  format: z.string().refine((f) => Object.hasOwn(poFileTypes, f)),
  name: z.string().trim().min(1).max(160),
});

const poSchema = z.object({
  poNumber: z
    .string()
    .trim()
    .min(1, "Enter the PO number")
    .max(80, "Keep this under 80 characters"),
  poDate: dayField("Pick the date on the PO"),
});

export type PoData = {
  number: string;
  date: Date;
  filePublicId?: string;
  fileFormat?: string;
  fileName?: string;
};

/** The PO fields of a form. The file parts are left out when no new file was uploaded. */
export function readPoForm(formData: FormData): { po: PoData } | DocSaveState {
  const parsed = poSchema.safeParse({
    poNumber: String(formData.get("poNumber") ?? ""),
    poDate: String(formData.get("poDate") ?? ""),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const po: PoData = {
    number: parsed.data.poNumber,
    date: new Date(`${parsed.data.poDate}T00:00:00Z`),
  };
  const raw = formData.get("poFile");
  if (typeof raw === "string" && raw) {
    let json: unknown = null;
    try {
      json = JSON.parse(raw);
    } catch {}
    const file = fileSchema.safeParse(json);
    if (!file.success)
      return { error: "The file didn't upload properly. Please try again." };
    po.filePublicId = file.data.publicId;
    po.fileFormat = file.data.format;
    po.fileName = file.data.name;
  }
  return { po };
}

/** One PO number belongs to one quotation: an error when this customer's is already used. */
export async function poNumberTaken(
  customerId: string,
  number: string,
  quotationId: string,
): Promise<DocSaveState | null> {
  const other = await prisma.customerPo.findFirst({
    where: {
      customerId,
      quotationId: { not: quotationId },
      number: { equals: number, mode: "insensitive" },
    },
    select: { quotation: { select: { number: true } } },
  });
  return other
    ? {
        error: "Please fix the highlighted fields.",
        fieldErrors: {
          poNumber: `This PO is already recorded against ${other.quotation.number}`,
        },
      }
    : null;
}

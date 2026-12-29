// src/lib/images/private-files.ts
// Private uploads (customers' POs, suppliers' bills, expense receipts): checking what a form
// says was uploaded, and serving the file to signed-in staff. Callers check the session.
import "server-only";
import { z } from "zod";
import { type PoFile, poFileTypes } from "@/lib/documents/customer-po";
import { privateFileUrl, UPLOAD_FOLDERS } from "./cloudinary";

export type PrivateFolder =
  | "purchaseOrders"
  | "supplierBills"
  | "expenseReceipts";

/**
 * The uploaded file a form names in `field`: undefined when none was picked, null when it's
 * not one of our own uploads to that folder.
 */
export function readPrivateFile(
  formData: FormData,
  field: string,
  folder: PrivateFolder,
): PoFile | null | undefined {
  const raw = formData.get(field);
  if (typeof raw !== "string" || !raw) return undefined;
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {}
  const file = z
    .object({
      // Only files uploaded with one of our own tickets
      publicId: z
        .string()
        .max(200)
        .refine(
          (id) =>
            id.startsWith(`${UPLOAD_FOLDERS[folder]}/`) &&
            /^[a-z0-9/-]+$/.test(id),
        ),
      format: z.string().refine((f) => Object.hasOwn(poFileTypes, f)),
      name: z.string().trim().min(1).max(160),
    })
    .safeParse(json);
  return file.success ? file.data : null;
}

export const badUpload = "The file didn't upload properly. Please try again.";

/** Streams a private file through the server, so no working link to it ever leaves here. */
export async function servePrivateFile(
  file: {
    publicId: string | null;
    format: string | null;
    name: string | null;
  } | null,
  fallbackName: string,
) {
  const type = poFileTypes[file?.format ?? ""];
  if (!file?.publicId || !file.format || !type)
    return new Response("Not found", { status: 404 });
  const url = privateFileUrl(file.publicId, file.format);
  const res = url ? await fetch(url, { cache: "no-store" }) : null;
  if (!res?.ok || !res.body)
    return new Response("The file couldn't be opened. Please try again.", {
      status: 502,
    });
  return new Response(res.body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.name ?? `${fallbackName}.${file.format}`).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

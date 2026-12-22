// src/app/(dashboard)/admin/invoices/[id]/pdf/route.ts
// The invoice PDF for staff (any status). Opens in the browser; ?download=1 saves it.
import { requireStaff } from "@/lib/auth/session";
import {
  invoiceFileName,
  invoicePrintDoc,
  loadInvoiceDoc,
} from "@/lib/invoices/document";
import { renderDocumentPdf } from "@/lib/quotations/pdf";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const doc = await loadInvoiceDoc({ id });
  if (!doc) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  // ?style=pad: no letterhead, for printing on the pre-printed pad
  const pad = url.searchParams.get("style") === "pad";
  const pdf = await renderDocumentPdf(
    invoicePrintDoc(doc),
    pad ? "pad" : "letterhead",
  );
  const download = url.searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${invoiceFileName(doc.number, pad)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

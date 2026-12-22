// src/app/(dashboard)/admin/payments/[id]/pdf/route.ts
// The money receipt PDF. Opens in the browser; ?download=1 saves it, ?style=pad for the pad.
import { requireStaff } from "@/lib/auth/session";
import { loadReceiptDoc, receiptFileName } from "@/lib/payments/document";
import { renderReceiptPdf } from "@/lib/quotations/pdf";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const doc = await loadReceiptDoc(id);
  if (!doc) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const pad = url.searchParams.get("style") === "pad";
  const pdf = await renderReceiptPdf(doc, pad ? "pad" : "letterhead");
  const download = url.searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${receiptFileName(doc.number, pad)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

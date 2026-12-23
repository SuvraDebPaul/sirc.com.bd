// src/app/(dashboard)/admin/credit-notes/[id]/pdf/route.ts
// The credit note PDF for staff (customer credit notes only). Opens in the browser; ?download=1 saves it.
import { requireStaff } from "@/lib/auth/session";
import { renderDocumentPdf } from "@/lib/quotations/pdf";
import { creditNoteFileName, creditNotePrintDoc } from "@/lib/returns/document";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const doc = await creditNotePrintDoc(id);
  if (!doc) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  // ?style=pad: no letterhead, for printing on the pre-printed pad
  const pad = url.searchParams.get("style") === "pad";
  const pdf = await renderDocumentPdf(doc, pad ? "pad" : "letterhead");
  const download = url.searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${creditNoteFileName(doc.number, pad)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

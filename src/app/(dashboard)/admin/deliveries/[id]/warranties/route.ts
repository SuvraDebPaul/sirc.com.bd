// src/app/(dashboard)/admin/deliveries/[id]/warranties/route.ts
// All valid warranty certificates of a challan in one PDF, to print and send with it.
// ?download=1 saves it, ?style=pad for the pad.
import { requireStaff } from "@/lib/auth/session";
import { renderWarrantyPdf } from "@/lib/quotations/pdf";
import { loadWarrantyDocs, warrantyFileName } from "@/lib/warranty/document";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireStaff();
  const { id } = await params;
  const docs = UUID.test(id)
    ? await loadWarrantyDocs({ deliveryId: id, voidedAt: null })
    : [];
  if (!docs.length) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const pad = url.searchParams.get("style") === "pad";
  const pdf = await renderWarrantyPdf(docs, pad ? "pad" : "letterhead");
  const download = url.searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${warrantyFileName(docs[0].challanNumber ?? docs[0].number, pad)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

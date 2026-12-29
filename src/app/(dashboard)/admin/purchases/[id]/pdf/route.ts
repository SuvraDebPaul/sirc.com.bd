// src/app/(dashboard)/admin/purchases/[id]/pdf/route.ts
// The purchase order PDF. Opens in the browser; ?download=1 saves it, ?style=pad for the pad.

import { requireStaff } from "@/lib/auth/session";
import { renderPurchasePdf } from "@/lib/documents/pdf/purchase";
import { loadPurchaseDoc, purchaseFileName } from "@/lib/purchases/document";
import { UUID } from "@/lib/search-params";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const doc = await loadPurchaseDoc(id);
  if (!doc) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const pad = url.searchParams.get("style") === "pad";
  const pdf = await renderPurchasePdf(doc, pad ? "pad" : "letterhead");
  const download = url.searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${purchaseFileName(doc.number, pad)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

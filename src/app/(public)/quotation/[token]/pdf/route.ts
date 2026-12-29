// src/app/(public)/quotation/[token]/pdf/route.ts
// The customer's PDF copy, by the link's token. Drafts aren't shared.

import { getCurrentStaff } from "@/lib/auth/session";
import { renderQuotationPdf } from "@/lib/documents/pdf/priced";
import { loadQuotationDoc, quotationFileName } from "@/lib/quotations/document";

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!TOKEN.test(token)) return new Response("Not found", { status: 404 });
  const doc = await loadQuotationDoc({ publicToken: token });
  if (!doc || (doc.status === "DRAFT" && !(await getCurrentStaff())))
    return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  // ?style=pad: no letterhead, for printing on the pre-printed pad
  const pad = url.searchParams.get("style") === "pad";
  const pdf = await renderQuotationPdf(doc, pad ? "pad" : "letterhead");
  const download = url.searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${quotationFileName(doc.number, pad)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

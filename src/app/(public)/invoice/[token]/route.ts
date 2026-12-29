// src/app/(public)/invoice/[token]/route.ts
// The customer's invoice PDF, by the link's token. Drafts and void invoices aren't shared.

import { getCurrentStaff } from "@/lib/auth/session";
import { renderDocumentPdf } from "@/lib/documents/pdf/priced";
import {
  invoiceFileName,
  invoicePrintDoc,
  loadInvoiceDoc,
} from "@/lib/invoices/document";

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!TOKEN.test(token)) return new Response("Not found", { status: 404 });
  const doc = await loadInvoiceDoc({ publicToken: token });
  if (
    !doc ||
    ((doc.status === "DRAFT" || doc.status === "VOID") &&
      !(await getCurrentStaff()))
  )
    return new Response("Not found", { status: 404 });
  const pdf = await renderDocumentPdf(invoicePrintDoc(doc));
  const download = new URL(request.url).searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${invoiceFileName(doc.number)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

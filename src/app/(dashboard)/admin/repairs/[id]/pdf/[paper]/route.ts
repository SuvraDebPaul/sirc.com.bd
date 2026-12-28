// src/app/(dashboard)/admin/repairs/[id]/pdf/[paper]/route.ts
// A repair's receipt or service report as a PDF. ?download=1 saves it, ?style=pad for the pad.
import { requireStaff } from "@/lib/auth/session";
import { renderRepairPdf } from "@/lib/quotations/pdf";
import { loadRepairDoc, repairFileName } from "@/lib/repairs/document";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; paper: string }> },
) {
  await requireStaff();
  const { id, paper } = await params;
  const known = paper === "receipt" || paper === "report";
  const doc = known && UUID.test(id) ? await loadRepairDoc(id) : null;
  // The report says how it ended, so there's none before that
  if (!known || !doc || (paper === "report" && !doc.job.outcome))
    return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const pad = url.searchParams.get("style") === "pad";
  const pdf = await renderRepairPdf(doc, paper, pad ? "pad" : "letterhead");
  const number = paper === "receipt" ? doc.visit[0].number : doc.job.number;
  const download = url.searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${repairFileName(number, paper, pad)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

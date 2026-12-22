// src/app/(dashboard)/admin/purchase-orders/[id]/file/route.ts
// The uploaded copy of a customer's purchase order, for signed-in staff only. The file is
// private at Cloudinary; it's fetched here so no working link to it ever leaves the server.
import { requireStaff } from "@/lib/auth/session";
import { poFileTypes } from "@/lib/customer-po/po";
import { privateFileUrl } from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireStaff();
  const { id } = await params;
  const po = UUID.test(id)
    ? await prisma.customerPo.findUnique({
        where: { id },
        select: { filePublicId: true, fileFormat: true, fileName: true },
      })
    : null;
  const type = poFileTypes[po?.fileFormat ?? ""];
  if (!po?.filePublicId || !po.fileFormat || !type)
    return new Response("Not found", { status: 404 });
  const url = privateFileUrl(po.filePublicId, po.fileFormat);
  const file = url ? await fetch(url, { cache: "no-store" }) : null;
  if (!file?.ok || !file.body)
    return new Response("The file couldn't be opened. Please try again.", {
      status: 502,
    });
  return new Response(file.body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(po.fileName ?? `po.${po.fileFormat}`).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

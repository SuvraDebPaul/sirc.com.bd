// src/app/(dashboard)/admin/purchase-orders/[id]/file/route.ts
// The uploaded copy of a customer's purchase order, for signed-in staff only. The file is
// private at Cloudinary; it's fetched here so no working link to it ever leaves the server.

import { requireStaff } from "@/lib/auth/session";
import { servePrivateFile } from "@/lib/images/private-files";
import { prisma } from "@/lib/prisma";
import { UUID } from "@/lib/search-params";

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
  return servePrivateFile(
    po && {
      publicId: po.filePublicId,
      format: po.fileFormat,
      name: po.fileName,
    },
    "po",
  );
}

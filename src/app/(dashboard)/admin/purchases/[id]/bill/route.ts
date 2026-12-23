// src/app/(dashboard)/admin/purchases/[id]/bill/route.ts
// The uploaded copy of a supplier's bill, for signed-in staff only.
import { requireStaff } from "@/lib/auth/session";
import { servePrivateFile } from "@/lib/images/private-files";
import { prisma } from "@/lib/prisma";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireStaff();
  const { id } = await params;
  const p = UUID.test(id)
    ? await prisma.purchase.findUnique({
        where: { id },
        select: {
          billFilePublicId: true,
          billFileFormat: true,
          billFileName: true,
        },
      })
    : null;
  return servePrivateFile(
    p && {
      publicId: p.billFilePublicId,
      format: p.billFileFormat,
      name: p.billFileName,
    },
    "bill",
  );
}

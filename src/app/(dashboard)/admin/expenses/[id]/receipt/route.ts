// src/app/(dashboard)/admin/expenses/[id]/receipt/route.ts
// The uploaded receipt of an expense, for signed-in staff only.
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
  const e = UUID.test(id)
    ? await prisma.expense.findUnique({
        where: { id },
        select: { filePublicId: true, fileFormat: true, fileName: true },
      })
    : null;
  return servePrivateFile(
    e && { publicId: e.filePublicId, format: e.fileFormat, name: e.fileName },
    "receipt",
  );
}

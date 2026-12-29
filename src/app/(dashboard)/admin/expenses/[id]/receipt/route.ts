// src/app/(dashboard)/admin/expenses/[id]/receipt/route.ts
// The uploaded receipt of an expense, for signed-in staff only.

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

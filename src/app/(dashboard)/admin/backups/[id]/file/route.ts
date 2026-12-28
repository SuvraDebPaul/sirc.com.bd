// src/app/(dashboard)/admin/backups/[id]/file/route.ts
// Saves one backup on the admin's computer. The file is private at Cloudinary; it's fetched
// here so no working link to it ever leaves the server.
import { logActivity } from "@/lib/admin/activity-log";
import { formatDateTime } from "@/lib/admin/format";
import { requireAdmin } from "@/lib/auth/session";
import { backupFileName } from "@/lib/backup/keep";
import { getPrivateData } from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Vercel refuses answers over 4.5 MB unless they're sent in pieces. */
const PIECE = 1_000_000;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const staff = await requireAdmin();
  const { id } = await params;
  const backup = UUID.test(id)
    ? await prisma.backup.findFirst({ where: { id, status: "DONE" } })
    : null;
  if (!backup?.file) return new Response("Not found", { status: 404 });
  let data: Buffer;
  try {
    data = await getPrivateData(backup.file);
  } catch (e) {
    console.error("[backup] download failed:", (e as Error).message);
    return new Response("The backup couldn't be read. Try again in a minute.", {
      status: 502,
    });
  }
  // It holds everything, so it's on record who took a copy
  await logActivity(
    "STAFF",
    staff.id,
    staff.id,
    "backup",
    `Downloaded the backup of ${formatDateTime(backup.createdAt)}`,
  );
  let at = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (at >= data.length) return controller.close();
      controller.enqueue(new Uint8Array(data.subarray(at, at + PIECE)));
      at += PIECE;
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="${backupFileName(backup.createdAt)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

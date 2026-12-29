// src/lib/admin/settings/backups.ts
// The backups page, for admins.
import "server-only";
import { io } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { isLate, STUCK_MINUTES } from "@/lib/backup/keep";
import { nightlyState } from "@/lib/backup/run";
import { cloudinaryConfigured } from "@/lib/images/cloudinary";
import { countOldLeads } from "@/lib/leads/old-leads";
import { prisma } from "@/lib/prisma";

export async function getBackups() {
  await requireAdmin();
  await io();
  const [found, oldLeads] = await Promise.all([
    prisma.backup.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        automatic: true,
        madeBy: true,
        status: true,
        size: true,
        records: true,
        problem: true,
        createdAt: true,
      },
    }),
    countOldLeads(),
  ]);
  const stuck = Date.now() - STUCK_MINUTES * 60_000;
  const rows = found.map((r) =>
    r.status === "RUNNING" && r.createdAt.getTime() < stuck
      ? { ...r, status: "FAILED" as const, problem: "It was cut off." }
      : r,
  );
  const last = rows.find((r) => r.status === "DONE") ?? null;
  return {
    rows,
    last,
    late: isLate(last?.createdAt),
    nightly: nightlyState(),
    storage: cloudinaryConfigured(),
    /** Leads the next nightly job deletes. */
    oldLeads,
  };
}

export type BackupsView = Awaited<ReturnType<typeof getBackups>>;

/** For the menu's badge: 1 when the live site has no recent backup. */
export async function backupsLate() {
  if (nightlyState() === "local") return 0;
  const last = await prisma.backup.findFirst({
    where: { status: "DONE" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return isLate(last?.createdAt) ? 1 : 0;
}

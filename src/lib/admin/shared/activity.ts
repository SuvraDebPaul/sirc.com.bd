// src/lib/admin/shared/activity.ts
// What happened to a record, for its history.
import "server-only";
import type { ActivitySubject } from "@db/client";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function getActivities(
  subjectType: ActivitySubject,
  subjectId: string,
) {
  await requireStaff();
  return prisma.activity.findMany({
    where: { subjectType, subjectId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      action: true,
      detail: true,
      createdAt: true,
      staff: { select: { name: true } },
    },
  });
}

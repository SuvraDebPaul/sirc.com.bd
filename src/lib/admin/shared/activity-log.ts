// src/lib/admin/shared/activity-log.ts
// Writes a timeline entry (status change, note, email sent…). Kept out of the "use server"
// files on purpose: anything exported there can be called from the browser.
import "server-only";
import type { ActivitySubject, Prisma } from "@db/client";
import { prisma } from "@/lib/prisma";

export function logActivity(
  subjectType: ActivitySubject,
  subjectId: string,
  /** Null for events raised by the system or the customer. */
  staffId: string | null,
  action: string,
  detail: string,
) {
  return prisma.activity.create({
    data: { subjectType, subjectId, staffId, action, detail },
  });
}

/** Several entries in one go. */
export const logActivities = (rows: Prisma.ActivityCreateManyInput[]) =>
  prisma.activity.createMany({ data: rows });

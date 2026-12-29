// src/lib/admin/settings/backup-actions.ts
"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { type BackupResult, makeBackup } from "@/lib/backup/run";

export async function backUpNow(): Promise<BackupResult> {
  const staff = await requireAdmin();
  const result = await makeBackup(staff.name);
  refresh();
  return result;
}

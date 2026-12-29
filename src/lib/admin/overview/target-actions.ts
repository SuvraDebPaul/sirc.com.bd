// src/lib/admin/overview/target-actions.ts
// The monthly sales target on the overview (admins).
"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export type TargetState = { ok?: boolean; error?: string };

export async function saveSalesTarget(
  _prev: TargetState,
  form: FormData,
): Promise<TargetState> {
  await requireAdmin();
  const typed = String(form.get("target") ?? "").replace(/[৳,\s]/g, "");
  // Empty or 0 switches the target off
  if (!/^\d{0,10}$/.test(typed) || Number(typed) > 1_000_000_000)
    return { error: "Enter an amount in whole taka, up to 100 crore." };
  const saved = await prisma.siteSettings.updateMany({
    where: { id: 1 },
    data: { salesTarget: Number(typed) },
  });
  if (!saved.count) return { error: "Save the Settings page once first." };
  refresh();
  return { ok: true };
}

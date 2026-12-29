// src/lib/admin/accounts/money-account-actions.ts
// Add, rename, switch off and delete money accounts (Settings → Invoices & payments).
// Admins only. An account with payments can't be deleted, only switched off.
"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { requireAdmin } from "@/lib/auth/session";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";

const accountSchema = z.object({
  id: z.string().uuid().nullable(),
  name: z
    .string()
    .trim()
    .min(2, "Give the account a name")
    .max(60, "Keep it under 60 characters"),
  kind: z.enum(["CASH", "BANK", "MOBILE"]),
  details: z.string().trim().max(200, "Keep it under 200 characters"),
});

export async function saveMoneyAccount(input: {
  id: string | null;
  name: string;
  kind: string;
  details: string;
}): Promise<AdminActionState> {
  await requireAdmin();
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Check the account" };
  const { id, ...data } = parsed.data;
  const row = { ...data, details: data.details || null };
  try {
    if (id) await prisma.moneyAccount.update({ where: { id }, data: row });
    else {
      const last = await prisma.moneyAccount.aggregate({
        _max: { position: true },
      });
      await prisma.moneyAccount.create({
        data: { ...row, position: (last._max.position ?? 0) + 1 },
      });
    }
  } catch (e) {
    if (isUniqueClash(e))
      return { error: "There's already an account with that name" };
    throw e;
  }
  refresh();
  return { ok: true };
}

export async function setMoneyAccountActive(
  id: string,
  isActive: boolean,
): Promise<AdminActionState> {
  await requireAdmin();
  if (!z.string().uuid().safeParse(id).success) return { error: "Not found" };
  await prisma.moneyAccount.update({ where: { id }, data: { isActive } });
  refresh();
  return { ok: true };
}

export async function deleteMoneyAccount(
  id: string,
): Promise<AdminActionState> {
  await requireAdmin();
  if (!z.string().uuid().safeParse(id).success) return { error: "Not found" };
  const where = { where: { accountId: id } };
  const used = await Promise.all([
    prisma.paymentReceived.count(where),
    prisma.supplierPayment.count(where),
    prisma.expense.count(where),
    prisma.moneyMove.count({ where: { OR: [{ fromId: id }, { toId: id }] } }),
    prisma.moneyAccount.count({ where: { id, openingBalance: { not: 0 } } }),
  ]);
  if (used.some((n) => n > 0))
    return {
      error:
        "This account has an opening balance, or money recorded on it. Switch it off instead.",
    };
  await prisma.moneyAccount.delete({ where: { id } });
  refresh();
  return { ok: true };
}

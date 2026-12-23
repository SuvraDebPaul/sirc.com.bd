// src/lib/admin/money-actions.ts
// Record, change and delete money movements (transfers, owner's money, loans, tax paid,
// equipment), and set the opening balances. Admins only: these show what's in the accounts.
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { optionalText } from "@/lib/forms/fields";
import { moveInfo, moveKinds } from "@/lib/money/moves";
import { prisma } from "@/lib/prisma";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { booksStart } from "./money";

const idSchema = z.string().uuid();
const LIMIT = 1_000_000_000;

const moveSchema = z.object({
  id: idSchema.nullable(),
  kind: z.enum(moveKinds),
  date: dayField("Pick the date"),
  amount: z.coerce.number().int().min(1, "Enter the amount").max(LIMIT),
  charge: z.coerce.number().int().min(0).max(10_000_000),
  fromId: idSchema.nullable(),
  toId: idSchema.nullable(),
  party: optionalText(120),
  reference: optionalText(80),
  notes: optionalText(1000),
});

const fail = (field: string, message: string): DocSaveState => ({
  error: "Please fix the highlighted fields.",
  fieldErrors: { [field]: message },
});

export async function saveMoneyMove(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireAdmin();
  const parsed = parsePayload(formData, moveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const info = moveInfo[v.kind];
  const current = v.id
    ? await prisma.moneyMove.findUnique({
        where: { id: v.id },
        select: { amount: true, fromId: true, toId: true },
      })
    : null;
  if (v.id && !current) return { error: "This record no longer exists." };

  const start = await booksStart();
  const old = Boolean(start && v.date < start);
  if (old && info.onlyAfterStart)
    return fail(
      "date",
      `The books start on ${formatDay(start as string)}: anything earlier is already in the opening balances.`,
    );
  if (info.party?.required && !v.party)
    return fail("party", "Fill this in, so it can be told apart later");

  // Only the accounts this kind uses, whatever the form still had chosen
  const fromId = info.from ? v.fromId : null;
  const toId = info.to ? v.toId : null;
  if (!old) {
    if (info.from && !fromId) return fail("fromId", "Pick the account");
    if (info.to && !toId) return fail("toId", "Pick the account");
  }
  if (fromId && fromId === toId)
    return fail("toId", "Pick a different account from the first");
  for (const [field, id, had] of [
    ["fromId", fromId, current?.fromId],
    ["toId", toId, current?.toId],
  ] as const) {
    if (!id) continue;
    const account = await prisma.moneyAccount.findUnique({
      where: { id },
      select: { isActive: true },
    });
    if (!account || (!account.isActive && id !== had))
      return fail(field, "Pick an account that's switched on");
  }

  const data = {
    kind: v.kind,
    date: new Date(`${v.date}T00:00:00Z`),
    amount: v.amount,
    charge: v.kind === "TRANSFER" ? v.charge : 0,
    fromId,
    toId,
    party: v.kind === "TRANSFER" ? null : (v.party ?? null),
    reference: v.reference ?? null,
    notes: v.notes ?? null,
  };
  const { id } = v.id
    ? await prisma.moneyMove.update({
        where: { id: v.id },
        data,
        select: { id: true },
      })
    : await prisma.moneyMove.create({
        data: { ...data, recordedById: staff.id },
        select: { id: true },
      });
  const taka = (n: number) => `${n.toLocaleString("en-US")} taka`;
  await logActivity(
    "MONEY_MOVE",
    id,
    staff.id,
    v.id ? "edited" : "created",
    current && current.amount !== v.amount
      ? `Amount ${taka(current.amount)} → ${taka(v.amount)}`
      : v.id
        ? "Edited"
        : `${info.label}, ${taka(v.amount)}`,
  );
  redirect("/admin/money?saved=1");
}

export async function deleteMoneyMove(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "MONEY_MOVE", subjectId: id },
    }),
    prisma.moneyMove.deleteMany({ where: { id } }),
  ]);
  redirect("/admin/money?deleted=1");
}

const startSchema = z.object({
  start: dayField("Pick the day"),
  balances: z
    .array(
      z.object({
        id: idSchema,
        amount: z.coerce.number().int().min(-LIMIT).max(LIMIT),
      }),
    )
    .max(200),
});

/** The day the books start, and what each account had in it that morning. */
export async function saveStartingBalances(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  await requireAdmin();
  const parsed = parsePayload(formData, startSchema);
  if (!("data" in parsed)) return parsed;
  const { start, balances } = parsed.data;
  if (start > dhakaToday())
    return fail("start", "Pick today or an earlier day");
  await prisma.$transaction([
    prisma.siteSettings.update({
      where: { id: 1 },
      data: { booksStart: new Date(`${start}T00:00:00Z`) },
      select: { id: true },
    }),
    ...balances.map((b) =>
      prisma.moneyAccount.updateMany({
        where: { id: b.id },
        data: { openingBalance: b.amount },
      }),
    ),
  ]);
  redirect("/admin/money?started=1");
}

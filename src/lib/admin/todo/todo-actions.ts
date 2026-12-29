// src/lib/admin/todo/todo-actions.ts
// Put something on the to-do list off until a later day, bring it back, and email the list
// on request. Staff and admins alike; each reminder goes on the document's timeline.
"use server";

import type { ActivitySubject } from "@db/client";
import { refresh } from "next/cache";
import { z } from "zod";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { logActivity } from "@/lib/admin/shared/activity-log";
import { dhakaDayStart } from "@/lib/admin/shared/dhaka";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { dayDate, dhakaToday, formatDay } from "@/lib/dates";
import { optionalText } from "@/lib/forms/fields";
import { TO_FIX } from "@/lib/forms/to-fix";
import { emailTodo } from "@/lib/mail/todo";
import { prisma } from "@/lib/prisma";
import { lastReminderDay } from "@/lib/todo/todo";

export type ReminderState = AdminActionState & {
  fieldErrors?: Record<string, string>;
};

const target = z.object({
  kind: z.enum([
    "CUSTOMER",
    "LEAD",
    "ORDER",
    "QUOTATION",
    "INVOICE",
    "BILL",
    "STOCK",
    "REPAIR",
  ]),
  id: z.string().uuid(),
});
type Kind = z.infer<typeof target>["kind"];

const timeline: Record<Kind, ActivitySubject> = {
  CUSTOMER: "CUSTOMER",
  LEAD: "LEAD",
  ORDER: "ORDER",
  QUOTATION: "QUOTATION",
  INVOICE: "INVOICE",
  BILL: "PURCHASE",
  STOCK: "PRODUCT",
  REPAIR: "REPAIR",
};

function exists(kind: Kind, id: string) {
  const where = { where: { id } };
  switch (kind) {
    case "CUSTOMER":
      return prisma.customer.count(where);
    case "LEAD":
      return prisma.quoteRequest.count(where);
    case "ORDER":
      return prisma.order.count(where);
    case "QUOTATION":
      return prisma.quotation.count(where);
    case "INVOICE":
      return prisma.invoice.count(where);
    case "BILL":
      return prisma.purchase.count(where);
    case "STOCK":
      return prisma.product.count(where);
    case "REPAIR":
      return prisma.repairJob.count(where);
  }
}

const readTarget = (formData: FormData) =>
  target.safeParse({ kind: formData.get("kind"), id: formData.get("id") });

export async function remindLater(
  _prev: ReminderState,
  formData: FormData,
): Promise<ReminderState> {
  const staff = await requireStaff();
  const subject = readTarget(formData);
  if (!subject.success) return { error: "Invalid request." };
  const today = dhakaToday();
  const parsed = z
    .object({
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a day")
        .refine((d) => !Number.isNaN(Date.parse(d)), "Pick a day")
        .refine((d) => d > today, "Pick a day after today")
        .refine((d) => d <= lastReminderDay(today), "Pick a day within a year"),
      note: optionalText(300),
    })
    .safeParse({
      date: String(formData.get("date") ?? ""),
      note: String(formData.get("note") ?? ""),
    });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: TO_FIX, fieldErrors };
  }
  const { kind, id } = subject.data;
  const { date } = parsed.data;
  const note = parsed.data.note ?? null;
  if (!(await exists(kind, id))) return { error: "This no longer exists." };

  if (kind === "CUSTOMER")
    await prisma.customer.update({
      where: { id },
      data: { followUpAt: dhakaDayStart(date), followUpNote: note },
    });
  else {
    const data = {
      remindAt: dayDate(date),
      note,
      staffId: staff.id,
    };
    await prisma.reminder.upsert({
      where: { kind_subjectId: { kind, subjectId: id } },
      create: { kind, subjectId: id, ...data },
      update: data,
    });
  }
  await logActivity(
    timeline[kind],
    id,
    staff.id,
    "follow-up",
    `Follow up on ${formatDay(date)}${note ? `: ${note}` : ""}`,
  );
  refresh();
  return { ok: true };
}

/** Forgets the reminder: the document is listed again as soon as its own rule says so. */
export async function clearReminder(
  _prev: ReminderState,
  formData: FormData,
): Promise<ReminderState> {
  await requireStaff();
  const subject = readTarget(formData);
  if (!subject.success) return { error: "Invalid request." };
  const { kind, id } = subject.data;
  if (kind === "CUSTOMER")
    await prisma.customer.updateMany({
      where: { id },
      data: { followUpAt: null, followUpNote: null },
    });
  else await prisma.reminder.deleteMany({ where: { kind, subjectId: id } });
  refresh();
  return { ok: true };
}

/** Sends today's list to the addresses in Settings, now. */
export async function emailTodoNow(
  _prev: ReminderState,
  _formData: FormData,
): Promise<ReminderState> {
  await requireAdmin();
  const result = await emailTodo();
  return result.ok ? { ok: true } : { error: result.error };
}

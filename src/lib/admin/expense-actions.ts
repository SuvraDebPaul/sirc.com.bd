// src/lib/admin/expense-actions.ts
// Record, change and delete expenses. Staff record and edit; only admins delete.
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import {
  createPrivateTicket,
  destroyPrivateFile,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { badUpload, readPrivateFile } from "@/lib/images/private-files";
import { prisma } from "@/lib/prisma";
import type { ExpenseFormValues } from "@/lib/purchases/form";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { nextDocumentNumber } from "./numbering";
import { orderLabel, purchaseLabel } from "./purchases";

const idSchema = z.string().uuid();

const saveSchema = z.object({
  id: z.string().uuid().nullable(),
  date: dayField("Pick the date"),
  category: z.string().trim().min(1, "Pick a category").max(80),
  amount: z.coerce.number().int().min(1, "Enter the amount").max(1_000_000_000),
  mode: z.string().trim().min(1, "Pick how it was paid").max(40),
  accountId: z.string().uuid().nullable(),
  payee: optionalText(120),
  reference: optionalText(80),
  notes: optionalText(1000),
  link: z
    .object({ type: z.enum(["purchase", "order"]), id: z.string().uuid() })
    .nullable(),
});

/** A signed upload for one receipt, stored privately. */
export async function getReceiptTicket(): Promise<
  UploadTicket | { error: string }
> {
  await requireStaff();
  return (
    createPrivateTicket({ folder: "expenseReceipts", name: "receipt" }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

export async function saveExpense(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, saveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const file = readPrivateFile(formData, "receiptFile", "expenseReceipts");
  if (file === null) return { error: badUpload };
  const fail = (field: string, message: string): DocSaveState => ({
    error: "Please fix the highlighted fields.",
    fieldErrors: { [field]: message },
  });

  const current = v.id
    ? await prisma.expense.findUnique({
        where: { id: v.id },
        select: {
          accountId: true,
          amount: true,
          purchaseId: true,
          orderId: true,
          filePublicId: true,
        },
      })
    : null;
  if (v.id && !current) return { error: "This expense no longer exists." };
  if (v.accountId) {
    const account = await prisma.moneyAccount.findUnique({
      where: { id: v.accountId },
      select: { isActive: true },
    });
    if (!account || (!account.isActive && current?.accountId !== v.accountId))
      return fail("accountId", "Pick an account that's switched on");
  }
  const purchaseId = v.link?.type === "purchase" ? v.link.id : null;
  const orderId = v.link?.type === "order" ? v.link.id : null;
  if (
    (purchaseId &&
      !(await prisma.purchase.count({ where: { id: purchaseId } }))) ||
    (orderId && !(await prisma.order.count({ where: { id: orderId } })))
  )
    return fail("link", "It no longer exists. Pick another, or none.");

  const data = {
    date: new Date(`${v.date}T00:00:00Z`),
    category: v.category,
    amount: v.amount,
    mode: v.mode,
    accountId: v.accountId,
    payee: v.payee ?? null,
    reference: v.reference ?? null,
    notes: v.notes ?? null,
    purchaseId,
    orderId,
    ...(file
      ? {
          filePublicId: file.publicId,
          fileFormat: file.format,
          fileName: file.name,
        }
      : {}),
  };
  let id = v.id;
  if (v.id) {
    await prisma.expense.update({ where: { id: v.id }, data });
    // A replaced receipt is deleted once the new one is saved
    if (file && current?.filePublicId && current.filePublicId !== file.publicId)
      await destroyPrivateFile(current.filePublicId);
  } else {
    for (let attempt = 0; attempt < 3 && !id; attempt++) {
      try {
        const created = await prisma.expense.create({
          select: { id: true },
          data: {
            ...data,
            number: await nextDocumentNumber("expense"),
            recordedById: staff.id,
          },
        });
        id = created.id;
      } catch (e) {
        if (!isUniqueClash(e)) throw e;
      }
    }
    if (!id) return { error: "Couldn't save the expense. Please try again." };
  }

  const taka = `${v.amount.toLocaleString("en-US")} taka`;
  await logActivity(
    "EXPENSE",
    id as string,
    staff.id,
    v.id ? "edited" : "created",
    v.id && current?.amount !== v.amount
      ? `Amount ${current?.amount.toLocaleString("en-US")} → ${taka}`
      : v.id
        ? "Edited"
        : "Recorded",
  );
  if (purchaseId && current?.purchaseId !== purchaseId)
    await logActivity(
      "PURCHASE",
      purchaseId,
      staff.id,
      "payment",
      `Import cost added: ${v.category}, ${taka}`,
    );
  if (orderId && current?.orderId !== orderId)
    await logActivity(
      "ORDER",
      orderId,
      staff.id,
      "payment",
      `Expense added: ${v.category}, ${taka}`,
    );
  // Back to where the money was spent for
  redirect(
    purchaseId
      ? `/admin/purchases/${purchaseId}?cost=1`
      : orderId
        ? `/admin/orders/${orderId}#costs`
        : "/admin/expenses?saved=1",
  );
}

export async function deleteExpense(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const e = await prisma.expense.findUnique({
    where: { id },
    select: { filePublicId: true },
  });
  if (!e) redirect("/admin/expenses");
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "EXPENSE", subjectId: id },
    }),
    prisma.expense.delete({ where: { id } }),
  ]);
  if (e.filePublicId) await destroyPrivateFile(e.filePublicId);
  redirect("/admin/expenses?deleted=1");
}

/** Purchases or sales orders for "What was it for?"; the latest when nothing's typed. */
export async function searchExpenseLinks(
  type: "purchase" | "order",
  q: string,
): Promise<NonNullable<ExpenseFormValues["link"]>[]> {
  await requireStaff();
  const term = q.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  if (type === "purchase") {
    const rows = await prisma.purchase.findMany({
      where: {
        status: { not: "CANCELLED" },
        ...(term
          ? {
              OR: [
                { number: like },
                { billNumber: like },
                { reference: like },
                { supplier: { name: like } },
              ],
            }
          : {}),
      },
      orderBy: [{ orderDate: "desc" }, { number: "desc" }],
      take: 10,
      select: {
        id: true,
        number: true,
        orderDate: true,
        supplier: { select: { name: true } },
      },
    });
    return rows.map((p) => ({ type, id: p.id, label: purchaseLabel(p) }));
  }
  const rows = await prisma.order.findMany({
    where: {
      status: { not: "CANCELLED" },
      ...(term
        ? {
            OR: [
              { number: like },
              { name: like },
              { company: like },
              { quotation: { customerPo: { number: like } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { id: true, number: true, name: true, company: true },
  });
  return rows.map((o) => ({ type, id: o.id, label: orderLabel(o) }));
}

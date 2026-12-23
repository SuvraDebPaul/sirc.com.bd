// src/lib/admin/refund-actions.ts
// Money paid back to a customer, or by a supplier. It always comes out of an advance: money
// paid and not used on an invoice or bill. Staff record and correct; only admins delete.
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";
import {
  currencyCodes,
  formatMoney,
  round2,
  TAKA,
} from "@/lib/purchases/money";
import { dhakaToday } from "@/lib/quotations/dates";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { advancesOf } from "./credit-source";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { nextDocumentNumber } from "./numbering";

const idSchema = z.string().uuid();
const TX = { maxWait: 10_000, timeout: 20_000 };

const saveSchema = z.object({
  id: z.string().uuid().nullable(),
  kind: z.enum(["CUSTOMER", "SUPPLIER"]),
  partyId: z.string().uuid(),
  date: dayField("Pick the date"),
  currency: z.string().refine((c) => currencyCodes.includes(c), "Pick one"),
  amount: z.coerce
    .number()
    .min(0)
    .max(999_999_999)
    .transform(round2)
    .refine((n) => n > 0, "Enter the amount"),
  amountTaka: z.coerce.number().min(0).max(1_000_000_000).transform(Math.round),
  mode: z.string().trim().min(1, "Pick how it was paid").max(40),
  accountId: z.string().uuid().nullable(),
  reference: optionalText(80),
  notes: optionalText(1000),
});

class RefundProblem extends Error {}

export async function saveRefund(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, saveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const fail = (field: string, message: string): DocSaveState => ({
    error: "Please fix the highlighted fields.",
    fieldErrors: { [field]: message },
  });
  const customer = v.kind === "CUSTOMER";
  if (v.date > dhakaToday()) return fail("date", "Can't be in the future");
  const currency = customer ? TAKA : v.currency;
  if (customer && !Number.isInteger(v.amount))
    return fail("amount", "Use whole taka");
  const amountTaka = currency === TAKA ? Math.round(v.amount) : v.amountTaka;
  if (!amountTaka)
    return fail("amountTaka", "Enter the taka that reached your account");

  const current = v.id
    ? await prisma.refund.findUnique({
        where: { id: v.id },
        select: {
          number: true,
          kind: true,
          customerId: true,
          supplierId: true,
          currency: true,
          accountId: true,
        },
      })
    : null;
  if (v.id && !current) return { error: "This refund no longer exists." };
  if (
    current &&
    (current.kind !== v.kind ||
      (current.customerId ?? current.supplierId) !== v.partyId ||
      current.currency !== currency)
  )
    return { error: "This refund just changed. Reload the page." };
  const party = customer
    ? await prisma.customer.findUnique({
        where: { id: v.partyId },
        select: { id: true },
      })
    : await prisma.supplier.findUnique({
        where: { id: v.partyId },
        select: { id: true },
      });
  if (!party) return { error: "Pick who it's for." };
  if (v.accountId) {
    const account = await prisma.moneyAccount.findUnique({
      where: { id: v.accountId },
      select: { isActive: true },
    });
    if (!account || (!account.isActive && current?.accountId !== v.accountId))
      return fail("accountId", "Pick an account that's switched on");
  }

  const data = {
    date: new Date(`${v.date}T00:00:00Z`),
    amount: v.amount,
    amountTaka,
    mode: v.mode,
    accountId: v.accountId,
    reference: v.reference ?? null,
    notes: v.notes ?? null,
  };
  const paid = formatMoney(v.amount, currency);
  let id = v.id;
  let number = current?.number ?? "";
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    try {
      id = await prisma.$transaction(async (tx) => {
        // One refund at a time for each customer or supplier
        await (customer
          ? tx.$queryRaw`SELECT id FROM customers WHERE id = ${v.partyId} FOR UPDATE`
          : tx.$queryRaw`SELECT id FROM suppliers WHERE id = ${v.partyId} FOR UPDATE`);
        // Out of the oldest advances, none of them paid after the refund
        const advances = (await advancesOf(v.kind, v.partyId, v.id, tx)).filter(
          (a) => a.currency === currency && a.day <= v.date,
        );
        const free = round2(advances.reduce((n, a) => n + a.left, 0));
        if (v.amount > free)
          throw new RefundProblem(
            free
              ? `Only ${formatMoney(free, currency)} was free to pay back on that day.`
              : "There was no advance to pay back on that day.",
          );
        let left = v.amount;
        const allocations = advances.flatMap((a) => {
          const part = round2(Math.min(left, a.left));
          if (part <= 0) return [];
          left = round2(left - part);
          return [
            {
              ...(customer
                ? { paymentId: a.paymentId }
                : { supplierPaymentId: a.paymentId }),
              amount: part,
              amountTaka:
                part >= a.left
                  ? a.leftTaka
                  : Math.round((a.leftTaka * part) / a.left),
            },
          ];
        });
        if (v.id) {
          await tx.refundAllocation.deleteMany({ where: { refundId: v.id } });
          await tx.refund.update({
            where: { id: v.id },
            data: { ...data, allocations: { create: allocations } },
          });
          return v.id;
        }
        number = await nextDocumentNumber(
          customer ? "refund" : "supplierRefund",
          tx,
        );
        const created = await tx.refund.create({
          select: { id: true },
          data: {
            ...data,
            number,
            kind: v.kind,
            customerId: customer ? v.partyId : null,
            supplierId: customer ? null : v.partyId,
            currency,
            recordedById: staff.id,
            allocations: { create: allocations },
          },
        });
        return created.id;
      }, TX);
      done = true;
    } catch (e) {
      if (e instanceof RefundProblem) return fail("amount", e.message);
      if (!isUniqueClash(e)) throw e;
      // The number was used already: step over it
      await nextDocumentNumber(customer ? "refund" : "supplierRefund");
    }
  }
  if (!done || !id) return { error: "Couldn't save the refund. Try again." };

  await logActivity(
    "REFUND",
    id,
    staff.id,
    v.id ? "edited" : "created",
    v.id ? "Edited the refund" : "Recorded",
  );
  if (!v.id)
    await logActivity(
      customer ? "CUSTOMER" : "SUPPLIER",
      v.partyId,
      staff.id,
      "payment",
      customer
        ? `Refunded ${paid} (${number}, ${v.mode})`
        : `Paid back ${paid} (${number}, ${v.mode})`,
    );
  redirect(`/admin/refunds/${id}?saved=1`);
}

/** Admins only. The money becomes an advance again. */
export async function deleteRefund(id: string): Promise<AdminActionState> {
  const staff = await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const r = await prisma.refund.findUnique({
    where: { id },
    select: { number: true, customerId: true, supplierId: true },
  });
  if (!r) redirect("/admin/refunds");
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "REFUND", subjectId: id },
    }),
    prisma.refund.delete({ where: { id } }),
  ]);
  const party = r.customerId ?? r.supplierId;
  if (party)
    await logActivity(
      r.customerId ? "CUSTOMER" : "SUPPLIER",
      party,
      staff.id,
      "payment",
      `Refund ${r.number} deleted`,
    );
  redirect("/admin/refunds?deleted=1");
}

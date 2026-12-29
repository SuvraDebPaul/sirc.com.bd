// src/lib/admin/sales/credit-note-actions.ts
// Saves and deletes credit notes: ours to a customer, and a supplier's to us. A credit note
// can't be changed once it's saved; only admins delete one. Saving it moves the returned
// goods, lowers what the invoice or bill is owed, and turns money paid above that into an
// advance again.
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { syncPurchases } from "@/lib/admin/purchases/purchase-costs";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { logActivity } from "@/lib/admin/shared/activity-log";
import {
  type DocSaveState,
  dayField,
  parsePayload,
} from "@/lib/admin/shared/document-input";
import { nextDocumentNumber } from "@/lib/admin/shared/numbering";
import { hold, TX } from "@/lib/admin/shared/turns";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { changeStock, StockProblem } from "@/lib/admin/stock/stock-serials";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { dayDate, dhakaToday, formatDay } from "@/lib/dates";
import { idSchema, optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import { TO_FIX } from "@/lib/forms/to-fix";
import { prisma } from "@/lib/prisma";
import { formatMoney, round2 } from "@/lib/purchases/money";
import { type CreditSource, creditTotals, freedBy } from "@/lib/returns/credit";
import { syncInvoices } from "./billing";
import { creditSource } from "./credit-source";

const amount = z.coerce.number().min(0).max(999_999_999).transform(round2);

const saveSchema = z.object({
  kind: z.enum(["CUSTOMER", "SUPPLIER"]),
  sourceId: z.string().uuid(),
  date: dayField("Pick the date"),
  reason: z
    .string()
    .trim()
    .min(3, "Say why, it's printed on the credit note")
    .max(120, "Keep it under 120 characters"),
  reference: optionalText(60),
  notes: optionalText(1000),
  extra: amount,
  lines: z
    .array(
      z.object({
        id: z.string().uuid(),
        quantity: z.coerce.number().int().min(0).max(99_999),
        amount,
        goods: z.enum(["BACK", "UNBILLED", "NONE"]),
        serials: z.string().max(40_000).default(""),
      }),
    )
    .max(200),
});

/** Something the form can fix; thrown so the transaction is undone. */
class CreditProblem extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

/** Holds who it's for, so money and credit on their documents can't both be used twice. */
async function holdParty(db: Db, kind: CreditSource["kind"], id: string) {
  if (kind === "CUSTOMER") {
    const inv = await db.invoice.findUnique({
      where: { id },
      select: { customerId: true },
    });
    if (inv) await hold(db, "customer", inv.customerId);
    return;
  }
  const p = await db.purchase.findUnique({
    where: { id },
    select: { supplierId: true },
  });
  if (p) await hold(db, "supplier", p.supplierId);
}

/** Takes `over` off the newest payments applied to the document: an advance again. */
async function freeMoney(
  db: Db,
  kind: CreditSource["kind"],
  id: string,
  over: number,
) {
  let left = over;
  if (kind === "CUSTOMER") {
    const rows = await db.paymentAllocation.findMany({
      where: { invoiceId: id },
      orderBy: [{ payment: { date: "desc" } }, { payment: { number: "desc" } }],
      select: { id: true, amount: true },
    });
    for (const a of rows) {
      if (left <= 0) break;
      const off = Math.min(left, a.amount);
      left -= off;
      if (off === a.amount)
        await db.paymentAllocation.delete({ where: { id: a.id } });
      else
        await db.paymentAllocation.update({
          where: { id: a.id },
          data: { amount: a.amount - off },
        });
    }
    return;
  }
  const rows = await db.supplierPaymentAllocation.findMany({
    where: { purchaseId: id },
    orderBy: [{ payment: { date: "desc" } }, { payment: { number: "desc" } }],
    select: { id: true, amount: true, amountTaka: true },
  });
  for (const a of rows) {
    if (left <= 0) break;
    const was = Number(a.amount);
    const off = Math.min(left, was);
    left = round2(left - off);
    const now = round2(was - off);
    if (now <= 0)
      await db.supplierPaymentAllocation.delete({ where: { id: a.id } });
    else
      await db.supplierPaymentAllocation.update({
        where: { id: a.id },
        data: {
          amount: now,
          amountTaka: Math.round((a.amountTaka * now) / was),
        },
      });
  }
}

export async function saveCreditNote(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, saveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const customer = v.kind === "CUSTOMER";
  if (v.date > dhakaToday())
    return {
      error: TO_FIX,
      fieldErrors: { date: "Can't be in the future" },
    };

  let saved: { id: string; freed: number; source: CreditSource } | null = null;
  let total = 0;
  let number = "";
  for (let attempt = 0; attempt < 3 && !saved; attempt++) {
    try {
      saved = await prisma.$transaction(async (tx) => {
        await holdParty(tx, v.kind, v.sourceId);
        const source = await creditSource(v.kind, v.sourceId, tx);
        if (!source)
          throw new CreditProblem("lines", "That document no longer exists.");
        if ("error" in source) throw new CreditProblem("lines", source.error);
        const money = (n: number) => formatMoney(n, source.currency);
        if (v.date < source.day)
          throw new CreditProblem(
            "date",
            `Can't be before ${formatDay(source.day)}, the date on ${source.number}`,
          );

        const picks = v.lines.filter((l) => l.quantity > 0 || l.amount > 0);
        if (new Set(picks.map((l) => l.id)).size !== picks.length)
          throw new CreditProblem("lines", "The same line is there twice.");
        const rows = picks.map((l) => {
          const line = source.lines.find((s) => s.id === l.id);
          if (!line)
            throw new CreditProblem(
              "lines",
              "The document just changed. Reload the page.",
            );
          if (l.quantity > line.unitsLeft)
            throw new CreditProblem(
              "lines",
              `${line.name}: only ${line.unitsLeft} left to credit.`,
            );
          if (l.amount > line.amountLeft + 0.001)
            throw new CreditProblem(
              "lines",
              `${line.name}: only ${money(line.amountLeft)} left to credit.`,
            );
          if (customer && !Number.isInteger(l.amount))
            throw new CreditProblem(
              "lines",
              `${line.name}: use whole taka, like the invoice.`,
            );
          if (l.goods !== "NONE" && !l.quantity)
            throw new CreditProblem("lines", `${line.name}: enter how many.`);
          if (!customer && l.goods === "UNBILLED")
            throw new CreditProblem("lines", "Pick what happened to the goods");
          // Only catalogue products have stock for the goods to go back to
          if (customer && l.goods === "BACK" && !line.productId)
            throw new CreditProblem(
              "lines",
              `${line.name} isn't a catalogue product, so it can't go back into stock. Pick another answer.`,
            );
          return { ...l, line };
        });
        if (v.extra > source.extraLeft + 0.001)
          throw new CreditProblem(
            "extra",
            `Only ${money(source.extraLeft)} left to credit`,
          );
        if (customer && !Number.isInteger(v.extra))
          throw new CreditProblem("extra", "Use whole taka");
        const t = creditTotals(source, picks, v.extra);
        if (t.tooMuch)
          throw new CreditProblem(
            "lines",
            `Only ${money(source.left.net)} before tax is left to credit on ${source.number}.`,
          );
        if (t.total <= 0)
          throw new CreditProblem("lines", "Enter what's being credited");

        // Charges follow the goods: a whole invoice redone doesn't change the deal
        const redone =
          rows.length > 0 && rows.every((r) => r.goods === "UNBILLED");
        const besides = [
          ...(v.extra
            ? [{ name: "Delivery and other charges", amount: v.extra }]
            : []),
          ...(t.adjustment
            ? [{ name: "Adjustment", amount: t.adjustment }]
            : []),
        ].map((b) => ({
          ...b,
          quantity: 0,
          goods: redone ? ("UNBILLED" as const) : ("NONE" as const),
        }));
        // Taken in the transaction, so a refused credit note leaves no gap
        number = await nextDocumentNumber(
          customer ? "creditNote" : "supplierCredit",
          tx,
        );
        const note = await tx.creditNote.create({
          select: { id: true },
          data: {
            number,
            kind: v.kind,
            date: dayDate(v.date),
            invoiceId: customer ? source.id : null,
            purchaseId: customer ? null : source.id,
            reason: v.reason,
            reference: customer ? null : (v.reference ?? null),
            notes: v.notes ?? null,
            currency: source.currency,
            net: t.net,
            vatAmount: t.vat,
            aitAmount: t.ait,
            total: t.total,
            createdById: staff.id,
            items: {
              create: [
                ...rows.map((r) => ({
                  invoiceItemId: customer ? r.id : null,
                  purchaseItemId: customer ? null : r.id,
                  productId: r.line.productId,
                  name: r.line.name,
                  unit: r.line.unit,
                  quantity: r.quantity,
                  amount: r.amount,
                  goods: r.goods,
                  serials:
                    r.goods === "BACK" && r.line.serials
                      ? r.serials.trim() || null
                      : null,
                })),
                ...besides,
              ].map((i, position) => ({ ...i, position })),
            },
          },
        });
        for (const r of rows)
          if (r.goods === "BACK" && r.line.productId)
            await changeStock(tx, {
              product: {
                id: r.line.productId,
                name: r.line.name,
                serials: r.line.serials,
              },
              reason: customer ? "RETURN" : "SUPPLIER_RETURN",
              date: dayDate(v.date),
              units: r.quantity,
              unitCost: null,
              serials: r.serials,
              notes: `${number} against ${source.number}`,
              staffId: staff.id,
              creditNoteId: note.id,
            });

        const before = round2(
          source.total - source.left.net - source.left.vat - source.left.ait,
        );
        const freed = freedBy({
          total: source.total,
          credited: round2(before + t.total),
          paid: source.paid,
        });
        if (freed > 0) await freeMoney(tx, v.kind, source.id, freed);
        await (customer
          ? syncInvoices([source.id], tx)
          : syncPurchases([source.id], tx));
        total = t.total;
        return { id: note.id, freed, source };
      }, TX);
    } catch (e) {
      if (e instanceof CreditProblem)
        return {
          error: TO_FIX,
          fieldErrors: { [e.field]: e.message },
        };
      if (e instanceof StockProblem)
        return {
          error: TO_FIX,
          fieldErrors: { lines: e.message },
        };
      if (!isUniqueClash(e)) throw e;
      // The number was used already: step over it
      await nextDocumentNumber(customer ? "creditNote" : "supplierCredit");
    }
  }
  if (!saved) return { error: "Couldn't save the credit note. Try again." };

  const { source, freed } = saved;
  const worth = formatMoney(total, source.currency);
  await logActivity("CREDIT_NOTE", saved.id, staff.id, "created", "Recorded");
  await logActivity(
    customer ? "INVOICE" : "PURCHASE",
    source.id,
    staff.id,
    "credit",
    `Credit note ${number} of ${worth}: ${v.reason}${freed > 0 ? `. ${formatMoney(freed, source.currency)} already paid became an advance` : ""}`,
  );
  await logActivity(
    customer ? "CUSTOMER" : "SUPPLIER",
    source.party.id,
    staff.id,
    "credit",
    `Credit note ${number} of ${worth} against ${source.number}`,
  );
  redirect(`/admin/credit-notes/${saved.id}?saved=1`);
}

/** Admins only. What it credited is owed again; goods it moved stay where they are. */
export async function deleteCreditNote(id: string): Promise<AdminActionState> {
  const staff = await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const n = await prisma.creditNote.findUnique({
    where: { id },
    select: {
      number: true,
      kind: true,
      invoiceId: true,
      purchaseId: true,
      vatForms: { where: { cancelledAt: null }, select: { id: true } },
    },
  });
  if (!n) redirect("/admin/credit-notes");
  if (n.vatForms.length)
    return { error: "This credit note has a Mushak 6.7. Cancel that first." };
  const sourceId = n.invoiceId ?? n.purchaseId;
  await prisma.$transaction(async (tx) => {
    if (sourceId) await holdParty(tx, n.kind, sourceId);
    await tx.activity.deleteMany({
      where: { subjectType: "CREDIT_NOTE", subjectId: id },
    });
    await tx.creditNote.delete({ where: { id } });
    if (n.invoiceId) await syncInvoices([n.invoiceId], tx);
    if (n.purchaseId) await syncPurchases([n.purchaseId], tx);
  }, TX);
  if (sourceId)
    await logActivity(
      n.invoiceId ? "INVOICE" : "PURCHASE",
      sourceId,
      staff.id,
      "credit",
      `Credit note ${n.number} deleted`,
    );
  redirect("/admin/credit-notes?deleted=1");
}

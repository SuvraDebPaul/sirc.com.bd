// src/lib/admin/purchase-actions.ts
// Create and change purchases, move them along (ordered, received, cancelled), and record the
// supplier's bill. Staff do all of it; only admins delete. Money figures are recalculated here.
"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { shownItem, shownItemSelect } from "@/lib/catalog/naming";
import { optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import {
  createPrivateTicket,
  destroyPrivateFile,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { badUpload, readPrivateFile } from "@/lib/images/private-files";
import { prisma } from "@/lib/prisma";
import {
  MAX_PURCHASE_LINES,
  type OrderToBuy,
  type PurchaseLineInput,
} from "@/lib/purchases/form";
import {
  currencyCodes,
  formatMoney,
  purchaseTotals,
  round2,
} from "@/lib/purchases/money";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import type { Prisma } from "../../../generated/prisma/client";
import type { PurchaseStatus } from "../../../generated/prisma/enums";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import {
  activeSigner,
  type DocSaveState,
  dayField,
  parsePayload,
} from "./document-input";
import { purchaseStatusName } from "./labels";
import { nextDocumentNumber } from "./numbering";
import { lastPrices } from "./purchase-costs";
import { lastRate, linesToBuy, orderLabel } from "./purchases";
import { dropPurchaseSerials } from "./stock-serials";
import { hold, inTurn, refuse, refuseField } from "./turns";

const idSchema = z.string().uuid();
const amount = z.coerce.number().min(0).max(999_999_999).transform(round2);
const optionalDay = (message: string) =>
  z.union([z.literal(""), dayField(message)]);
const day = (d: string) => (d ? new Date(`${d}T00:00:00Z`) : null);

const purchaseSchema = z.object({
  id: z.string().uuid().nullable(),
  supplierId: z.string().uuid({ message: "Pick the supplier" }),
  attention: optionalText(120),
  reference: optionalText(80),
  orderDate: dayField("Pick the order date"),
  expectedDate: optionalDay("Pick the expected date"),
  currency: z.string().refine((c) => currencyCodes.includes(c), "Pick one"),
  exchangeRate: z.coerce
    .number()
    .min(0)
    .max(100_000)
    .transform((n) => Math.round(n * 10_000) / 10_000),
  lines: z
    .array(
      z.object({
        productId: z.string().uuid().nullable(),
        orderItemId: z.string().uuid().nullable(),
        name: z
          .string()
          .trim()
          .min(1, "Give every line a description")
          .max(200, "Keep line names under 200 characters"),
        model: z.string().trim().max(100),
        brand: z.string().trim().max(100),
        details: z.string().trim().max(1000),
        unit: z.string().trim().max(20),
        quantity: z.coerce
          .number()
          .int()
          .min(1, "Every line needs a quantity")
          .max(1_000_000),
        unitPrice: amount,
      }),
    )
    .min(1, "Add at least one line")
    .max(MAX_PURCHASE_LINES, `Up to ${MAX_PURCHASE_LINES} lines`),
  discount: amount,
  freight: amount,
  vatPercent: z.coerce
    .number()
    .min(0, "Can't be negative")
    .max(50, "Up to 50%")
    .transform(round2),
  adjustment: z.coerce
    .number()
    .min(-10_000_000)
    .max(10_000_000)
    .transform(round2),
  shipping: optionalText(160),
  paymentTerms: optionalText(300),
  deliverTo: optionalText(400),
  notes: optionalText(2000),
  signedById: z.string().uuid().nullable(),
});

const fail = (field: string, message: string): DocSaveState => ({
  error: "Please fix the highlighted fields.",
  fieldErrors: { [field]: message },
});

const currentSelect = {
  status: true,
  supplierId: true,
  currency: true,
  amountPaid: true,
  credited: true,
  total: true,
} as const;

type CurrentPurchase = Prisma.PurchaseGetPayload<{
  select: typeof currentSelect;
}>;

/** Whether a purchase can take these changes, with what's paid and credited on it. */
function checkChange(
  p: CurrentPurchase | null,
  to: { supplierId: string; currency: string; total: number },
): CurrentPurchase {
  if (!p) return refuse("This purchase no longer exists.");
  if (p.status === "CANCELLED")
    refuse("Reopen this purchase before changing it.");
  if (Number(p.credited))
    refuse(
      "This purchase has a credit note from the supplier, so it can't be changed. Record another credit note instead.",
    );
  const paid = Number(p.amountPaid);
  if (paid > 0) {
    if (p.supplierId !== to.supplierId || p.currency !== to.currency)
      refuseField(
        "supplierId",
        "Payments are recorded on this purchase, so its supplier and currency can't change.",
      );
    if (to.total < paid)
      refuseField(
        "lines",
        `${formatMoney(paid, to.currency)} has already been paid: the total can't be less.`,
      );
  }
  return p;
}

export async function savePurchase(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, purchaseSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;

  const supplier = await prisma.supplier.findUnique({
    where: { id: v.supplierId },
    select: { id: true, name: true },
  });
  if (!supplier) return fail("supplierId", "Pick the supplier");
  if (v.currency !== "BDT" && !v.exchangeRate)
    return fail("exchangeRate", `Enter how many taka one ${v.currency} costs`);
  const totals = purchaseTotals(v.lines, v);
  if (v.discount > totals.subtotal)
    return fail("discount", "The discount is more than the subtotal");
  if (totals.total < 0)
    return fail("adjustment", "This makes the total less than zero");
  if (totals.total > 999_999_999_999)
    return fail("lines", "The total is too large. Check the prices.");

  // Links only to records that still exist
  const ids = (key: "productId" | "orderItemId") => [
    ...new Set(v.lines.flatMap((l) => (l[key] ? [l[key] as string] : []))),
  ];
  const [products, orderItems, signedById] = await Promise.all([
    prisma.product.findMany({
      where: { id: { in: ids("productId") } },
      select: { id: true },
    }),
    prisma.orderItem.findMany({
      where: { id: { in: ids("orderItemId") } },
      select: { id: true },
    }),
    activeSigner(v.signedById),
  ]);
  const has = (rows: { id: string }[], id: string | null) =>
    id && rows.some((r) => r.id === id) ? id : null;
  const items = v.lines.map((l, position) => ({
    position,
    productId: has(products, l.productId),
    orderItemId: has(orderItems, l.orderItemId),
    name: l.name,
    model: l.model || null,
    brand: l.brand || null,
    details: l.details || null,
    unit: l.unit || null,
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    lineTotal: round2(l.quantity * l.unitPrice),
  }));
  const data = {
    supplierId: supplier.id,
    attention: v.attention ?? null,
    reference: v.reference ?? null,
    orderDate: new Date(`${v.orderDate}T00:00:00Z`),
    expectedDate: day(v.expectedDate),
    currency: v.currency,
    exchangeRate: v.currency === "BDT" ? 1 : v.exchangeRate,
    subtotal: totals.subtotal,
    discount: v.discount,
    freight: v.freight,
    vatPercent: v.vatPercent,
    vatAmount: totals.vatAmount,
    adjustment: v.adjustment,
    total: totals.total,
    shipping: v.shipping ?? null,
    paymentTerms: v.paymentTerms ?? null,
    deliverTo: v.deliverTo ?? null,
    notes: v.notes ?? null,
    signedById,
  };

  if (v.id) {
    const id = v.id;
    const before = await prisma.purchase.findUnique({
      where: { id },
      select: { supplierId: true },
    });
    if (!before) return { error: "This purchase no longer exists." };
    const done = await inTurn(async (tx) => {
      for (const s of [...new Set([before.supplierId, supplier.id])].sort())
        await hold(tx, "supplier", s);
      const current = checkChange(
        await tx.purchase.findUnique({ where: { id }, select: currentSelect }),
        { ...v, total: totals.total },
      );
      await tx.purchaseItem.deleteMany({ where: { purchaseId: id } });
      await tx.purchase.update({
        where: { id },
        data: { ...data, items: { create: items } },
      });
      const dropped = await dropPurchaseSerials(
        tx,
        id,
        items.flatMap((i) => (i.productId ? [i.productId] : [])),
      );
      return { current, dropped };
    });
    if ("refused" in done) return done.refused;
    const { current, dropped } = done;
    const was = Number(current.total);
    await logActivity(
      "PURCHASE",
      v.id,
      staff.id,
      "edited",
      [
        was === totals.total
          ? "Edited"
          : `Edited: total ${formatMoney(was, current.currency)} → ${formatMoney(totals.total, v.currency)}`,
        dropped
          ? `${dropped} serial number${dropped === 1 ? "" : "s"} removed with their items`
          : "",
      ]
        .filter(Boolean)
        .join("; "),
    );
    redirect(`/admin/purchases/${v.id}?saved=1`);
  }

  let id: string | null = null;
  for (let attempt = 0; attempt < 3 && !id; attempt++) {
    try {
      const created = await prisma.purchase.create({
        select: { id: true, number: true },
        data: {
          ...data,
          number: await nextDocumentNumber("purchase"),
          createdById: staff.id,
          items: { create: items },
        },
      });
      id = created.id;
      await logActivity("PURCHASE", id, staff.id, "created", "Created");
      await logActivity(
        "SUPPLIER",
        supplier.id,
        staff.id,
        "order",
        `Purchase ${created.number} created, ${formatMoney(totals.total, v.currency)}`,
      );
    } catch (e) {
      if (!isUniqueClash(e)) throw e;
    }
  }
  if (!id) return { error: "Couldn't save the purchase. Please try again." };
  // Shows on the timeline of each deal it buys for
  const orders = await prisma.order.findMany({
    where: { items: { some: { purchaseItems: { some: { purchaseId: id } } } } },
    select: { id: true },
  });
  for (const o of orders)
    await logActivity(
      "ORDER",
      o.id,
      staff.id,
      "order",
      `Items ordered from ${supplier.name}`,
    );
  redirect(`/admin/purchases/${id}?saved=1`);
}

/** Where a purchase can go next. */
const nextStatuses: Record<PurchaseStatus, PurchaseStatus[]> = {
  DRAFT: ["ORDERED", "RECEIVED", "CANCELLED"],
  ORDERED: ["RECEIVED", "DRAFT", "CANCELLED"],
  RECEIVED: ["ORDERED"],
  CANCELLED: ["DRAFT"],
};

/** `receivedOn` is only used when the goods arrive. */
export async function setPurchaseStatus(
  id: string,
  to: PurchaseStatus,
  receivedOn = "",
): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const p = await prisma.purchase.findUnique({
    where: { id },
    select: { status: true, supplierId: true },
  });
  if (!p) return { error: "This purchase no longer exists." };
  if (!nextStatuses[p.status].includes(to))
    return {
      error: `A purchase that is ${purchaseStatusName[p.status].toLowerCase()} can't be moved there. Reload to see it.`,
    };
  if (to === "RECEIVED") {
    if (!dayField("").safeParse(receivedOn).success)
      return { error: "Pick the date the goods arrived." };
    if (receivedOn > dhakaToday())
      return { error: "The goods can't arrive in the future." };
  }
  const done = await inTurn(async (tx) => {
    await hold(tx, "supplier", p.supplierId);
    const [paid, credited] = await Promise.all([
      tx.supplierPaymentAllocation.count({ where: { purchaseId: id } }),
      tx.creditNote.count({ where: { purchaseId: id } }),
    ]);
    if (credited)
      refuse(
        "The supplier's credit note is for goods that arrived. An admin has to delete it first.",
      );
    if ((to === "CANCELLED" || to === "DRAFT") && paid)
      refuse(
        "Payments are recorded on this purchase. Take them off it first (edit the payment and keep the money as an advance).",
      );
    // Only if nobody changed it in the meantime
    const { count } = await tx.purchase.updateMany({
      where: { id, status: p.status },
      data: {
        status: to,
        receivedDate: to === "RECEIVED" ? day(receivedOn) : null,
      },
    });
    if (!count)
      refuse("Someone else just changed this purchase. Reload to see it.");
    return {};
  });
  if ("refused" in done) return { error: done.refused.error };
  await logActivity(
    "PURCHASE",
    id,
    staff.id,
    "status",
    to === "RECEIVED"
      ? `Goods received on ${formatDay(receivedOn)}`
      : `${purchaseStatusName[p.status]} → ${purchaseStatusName[to]}`,
  );
  refresh();
  return { ok: true };
}

/** A signed upload for one supplier bill, stored privately. */
export async function getBillTicket(): Promise<
  UploadTicket | { error: string }
> {
  await requireStaff();
  return (
    createPrivateTicket({ folder: "supplierBills", name: "bill" }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

const billSchema = z.object({
  billNumber: z
    .string()
    .trim()
    .min(1, "Enter the bill or invoice number")
    .max(80, "Keep this under 80 characters"),
  billDate: dayField("Pick the date on the bill"),
  dueDate: dayField("Pick when it's due"),
});

/** The supplier's bill on a purchase: its number, dates and copy. */
export async function saveBill(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid request." };
  const parsed = billSchema.safeParse({
    billNumber: String(formData.get("billNumber") ?? ""),
    billDate: String(formData.get("billDate") ?? ""),
    dueDate: String(formData.get("dueDate") ?? ""),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues)
      fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;
  if (v.dueDate < v.billDate)
    return fail("dueDate", "Must be on or after the bill date");
  const file = readPrivateFile(formData, "billFile", "supplierBills");
  if (file === null) return { error: badUpload };

  const p = await prisma.purchase.findUnique({
    where: { id: id.data },
    select: {
      status: true,
      supplierId: true,
      billNumber: true,
      billFilePublicId: true,
    },
  });
  if (!p) return { error: "This purchase no longer exists." };
  if (p.status === "CANCELLED")
    return { error: "This purchase is cancelled. Reopen it first." };
  const same = await prisma.purchase.findFirst({
    where: {
      supplierId: p.supplierId,
      id: { not: id.data },
      status: { not: "CANCELLED" },
      billNumber: { equals: v.billNumber, mode: "insensitive" },
    },
    select: { number: true },
  });
  if (same) return fail("billNumber", `This bill is already on ${same.number}`);

  await prisma.purchase.update({
    where: { id: id.data },
    data: {
      billNumber: v.billNumber,
      billDate: day(v.billDate),
      dueDate: day(v.dueDate),
      // A bill means the order was placed
      ...(p.status === "DRAFT" ? { status: "ORDERED" as const } : {}),
      ...(file
        ? {
            billFilePublicId: file.publicId,
            billFileFormat: file.format,
            billFileName: file.name,
          }
        : {}),
    },
  });
  // A replaced copy is deleted once the new one is saved
  if (file && p.billFilePublicId && p.billFilePublicId !== file.publicId)
    await destroyPrivateFile(p.billFilePublicId);
  await logActivity(
    "PURCHASE",
    id.data,
    staff.id,
    "edited",
    p.billNumber
      ? `Bill ${v.billNumber} updated`
      : `Bill ${v.billNumber} recorded, due ${formatDay(v.dueDate)}`,
  );
  refresh();
  return { ok: true };
}

/** Admins only, and only while no money is recorded on it. */
export async function deletePurchase(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const p = await prisma.purchase.findUnique({
    where: { id },
    select: { billFilePublicId: true, supplierId: true },
  });
  if (!p) redirect("/admin/purchases");
  const done = await inTurn(async (tx) => {
    await hold(tx, "supplier", p.supplierId);
    const uses = await tx.purchase.findUnique({
      where: { id },
      select: {
        _count: {
          select: { allocations: true, costs: true, creditNotes: true },
        },
      },
    });
    if (
      uses?._count.allocations ||
      uses?._count.costs ||
      uses?._count.creditNotes
    )
      refuse(
        "Payments, import costs or credit notes are recorded on this purchase, so it can't be deleted. Cancel it instead.",
      );
    await tx.activity.deleteMany({
      where: { subjectType: "PURCHASE", subjectId: id },
    });
    await dropPurchaseSerials(tx, id);
    await tx.purchase.deleteMany({ where: { id } });
    return {};
  });
  if ("refused" in done) return { error: done.refused.error };
  if (p.billFilePublicId) await destroyPrivateFile(p.billFilePublicId);
  redirect("/admin/purchases?deleted=1");
}

/* ----------------------------------------------------- the form's lookups */

/** Sales orders for "Add items from a sales order"; the latest when nothing's typed. */
export async function searchOrdersToBuy(q: string): Promise<OrderToBuy[]> {
  await requireStaff();
  const term = q.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  const rows = await prisma.order.findMany({
    where: {
      status: { not: "CANCELLED" },
      ...(term
        ? {
            OR: [
              { number: like },
              { name: like },
              { company: like },
              { quotation: { number: like } },
              { quotation: { customerPo: { number: like } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      number: true,
      name: true,
      company: true,
      quotation: { select: { customerPo: { select: { number: true } } } },
      items: { select: { productName: true, ...shownItemSelect } },
    },
  });
  return rows.map((o) => ({
    id: o.id,
    label: orderLabel(o),
    detail: [
      o.quotation?.customerPo ? `PO ${o.quotation.customerPo.number}` : null,
      o.items.slice(0, 3).map(shownItem).join(", "),
    ]
      .filter(Boolean)
      .join(" · "),
  }));
}

export async function orderLinesToBuy(
  orderId: string,
): Promise<PurchaseLineInput[]> {
  return linesToBuy(orderId);
}

/** The last price paid for a product, shown (and filled in) when it's picked. */
export async function lastPriceFor(productId: string) {
  await requireStaff();
  if (!idSchema.safeParse(productId).success) return null;
  return (await lastPrices([productId])).get(productId) ?? null;
}

/** The exchange rate last used for a currency; 0 when there's none. */
export async function rateFor(currency: string) {
  await requireStaff();
  return currencyCodes.includes(currency) ? lastRate(currency) : 0;
}

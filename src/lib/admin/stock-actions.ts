// src/lib/admin/stock-actions.ts
// Stock counts, returns and losses, serial numbers on purchases and challans, and each
// product's stock settings. Staff do all of it; only admins delete a serial number.
"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { shownProduct, shownSelect } from "@/lib/catalog/naming";
import { serialList } from "@/lib/deliveries/form";
import { optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";
import { dhakaToday } from "@/lib/quotations/dates";
import { MAX_SERIAL, serialKey, stockReasonName } from "@/lib/stock/stock";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import {
  changeStock,
  claimSerials,
  StockProblem,
  setPurchaseSerials,
} from "./stock-serials";

const idSchema = z.string().uuid();
const TX = { maxWait: 10_000, timeout: 20_000 };

/** The message to show for a problem the form can fix; anything else is a real error. */
function problem(e: unknown): { error: string } {
  if (e instanceof StockProblem) return { error: e.message };
  if (isUniqueClash(e))
    return {
      error: "Someone else just saved one of these serial numbers. Reload.",
    };
  throw e;
}

/* ------------------------------------------------------- stock changes */

const changeSchema = z.object({
  productId: z.string().uuid(),
  reason: z.enum([
    "COUNT",
    "RETURN",
    "SUPPLIER_RETURN",
    "DAMAGED",
    "LOST",
    "OWN_USE",
  ]),
  date: dayField("Pick the date"),
  units: z.coerce
    .number({ message: "Enter how many" })
    .int("Whole units only")
    .min(0, "Can't be negative")
    .max(1_000_000),
  unitCost: z.coerce.number().int().min(0).max(100_000_000).nullable(),
  serials: z.string().max(40_000).default(""),
  notes: optionalText(500),
});

export async function saveStockChange(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, changeSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const fail = (field: string, message: string): DocSaveState => ({
    error: "Please fix the highlighted fields.",
    fieldErrors: { [field]: message },
  });
  if (v.date > dhakaToday()) return fail("date", "Can't be in the future");
  if (v.reason !== "COUNT" && !v.units) return fail("units", "Enter how many");
  const product = await prisma.product.findUnique({
    where: { id: v.productId },
    select: { id: true, ...shownSelect, serialsSince: true },
  });
  if (!product) return { error: "This product no longer exists." };
  try {
    const { before, after } = await prisma.$transaction(
      (tx) =>
        changeStock(tx, {
          product: {
            id: product.id,
            name: shownProduct(product),
            serials: Boolean(product.serialsSince),
          },
          reason: v.reason,
          date: new Date(`${v.date}T00:00:00Z`),
          units: v.units,
          unitCost: v.unitCost || null,
          serials: v.serials,
          notes: v.notes ?? null,
          staffId: staff.id,
        }),
      TX,
    );
    await logActivity(
      "PRODUCT",
      product.id,
      staff.id,
      "edited",
      `${stockReasonName[v.reason]}: stock ${before} → ${after}`,
    );
  } catch (e) {
    return problem(e);
  }
  refresh();
  return { ok: true };
}

/* ------------------------------------------------------------ settings */

const settingsSchema = z.object({
  productId: z.string().uuid(),
  serials: z.boolean(),
  reorderLevel: z.number().int().min(0).max(1_000_000).nullable(),
});

export async function saveStockSettings(
  input: z.input<typeof settingsSchema>,
): Promise<AdminActionState> {
  await requireStaff();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success)
    return { error: "Enter a whole number, or leave it empty." };
  const v = parsed.data;
  const p = await prisma.product.findUnique({
    where: { id: v.productId },
    select: { serialsSince: true, updatedAt: true },
  });
  if (!p) return { error: "This product no longer exists." };
  await prisma.product.update({
    where: { id: v.productId },
    data: {
      reorderLevel: v.reorderLevel,
      serialsSince: v.serials ? (p.serialsSince ?? new Date()) : null,
      // Not a change to the product page: don't clash with someone editing it
      updatedAt: p.updatedAt,
    },
  });
  refresh();
  return { ok: true };
}

/* ------------------------------------------- serial numbers on documents */

const purchaseSerialsSchema = z.object({
  purchaseId: z.string().uuid(),
  products: z
    .array(
      z.object({
        productId: z.string().uuid(),
        serials: z.string().max(40_000),
      }),
    )
    .max(200),
});

/** The serial numbers that arrived on a purchase; products listed here start being followed. */
export async function savePurchaseSerials(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, purchaseSerialsSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const p = await prisma.purchase.findUnique({
    where: { id: v.purchaseId },
    select: {
      status: true,
      items: { select: { productId: true, name: true, quantity: true } },
    },
  });
  if (!p) return { error: "This purchase no longer exists." };
  if (p.status !== "RECEIVED")
    return { error: "Mark the goods received first." };
  try {
    const total = await prisma.$transaction(async (tx) => {
      let n = 0;
      for (const row of v.products) {
        const lines = p.items.filter((i) => i.productId === row.productId);
        if (!lines.length)
          throw new StockProblem(
            "This purchase just changed. Reload the page.",
          );
        await tx.product.updateMany({
          where: { id: row.productId, serialsSince: null },
          data: { serialsSince: new Date() },
        });
        n += await setPurchaseSerials(
          tx,
          v.purchaseId,
          {
            id: row.productId,
            name: lines[0].name,
            quantity: lines.reduce((m, l) => m + l.quantity, 0),
          },
          row.serials,
        );
      }
      return n;
    }, TX);
    await logActivity(
      "PURCHASE",
      v.purchaseId,
      staff.id,
      "edited",
      `Serial numbers saved: ${total} unit${total === 1 ? "" : "s"}`,
    );
  } catch (e) {
    return problem(e);
  }
  refresh();
  return { ok: true };
}

const deliverySerialsSchema = z.object({
  deliveryId: z.string().uuid(),
  items: z
    .array(z.object({ id: z.string().uuid(), serials: z.string().max(8000) }))
    .max(200),
});

/** Fills in or corrects serial numbers on a challan that has already left. */
export async function saveDeliverySerials(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, deliverySerialsSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;
  const d = await prisma.delivery.findUnique({
    where: { id: v.deliveryId },
    select: {
      status: true,
      items: {
        select: {
          id: true,
          productId: true,
          name: true,
          quantity: true,
          serials: true,
        },
      },
    },
  });
  if (!d) return { error: "This challan no longer exists." };
  if (d.status === "CANCELLED") return { error: "This challan is cancelled." };
  const items = d.items.map((i) => {
    const sent = v.items.find((x) => x.id === i.id);
    return sent
      ? { ...i, serials: serialList(sent.serials).join("\n") || null }
      : i;
  });
  const over = items.find(
    (i) => serialList(i.serials ?? "").length > i.quantity,
  );
  if (over)
    return { error: `${over.name}: more serial numbers than units delivered.` };
  try {
    await prisma.$transaction(async (tx) => {
      for (const i of items)
        await tx.deliveryItem.update({
          where: { id: i.id },
          data: { serials: i.serials },
        });
      await claimSerials(tx, v.deliveryId, items, d.items);
    }, TX);
  } catch (e) {
    return problem(e);
  }
  await logActivity(
    "DELIVERY",
    v.deliveryId,
    staff.id,
    "edited",
    "Serial numbers updated",
  );
  refresh();
  return { ok: true };
}

/* ------------------------------------------------- one serial number */

/** Corrects a typing mistake on a unit that hasn't left. */
export async function renameSerial(
  id: string,
  serial: string,
): Promise<AdminActionState> {
  const staff = await requireStaff();
  const key = serialKey(serial);
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  if (!key || key.length > MAX_SERIAL || serialList(key).length > 1)
    return { error: "Enter one serial number." };
  const u = await prisma.stockSerial.findUnique({
    where: { id },
    select: { serial: true, productId: true, deliveryId: true },
  });
  if (!u) return { error: "This serial number no longer exists." };
  if (u.deliveryId)
    return { error: "It's on a challan: correct it there instead." };
  if (u.serial === key) return { ok: true };
  try {
    await prisma.stockSerial.update({ where: { id }, data: { serial: key } });
  } catch (e) {
    if (isUniqueClash(e))
      return { error: `${key} is already recorded for this product.` };
    throw e;
  }
  await logActivity(
    "PRODUCT",
    u.productId,
    staff.id,
    "edited",
    `Serial number ${u.serial} corrected to ${key}`,
  );
  refresh();
  return { ok: true };
}

/** Admins only. The stock quantity stays the same. */
export async function deleteSerial(id: string): Promise<AdminActionState> {
  const staff = await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const u = await prisma.stockSerial.findUnique({
    where: { id },
    select: { serial: true, productId: true, deliveryId: true },
  });
  if (!u) return { ok: true };
  if (u.deliveryId)
    return { error: "It's on a challan: take it off there first." };
  await prisma.stockSerial.delete({ where: { id } });
  await logActivity(
    "PRODUCT",
    u.productId,
    staff.id,
    "edited",
    `Serial number ${u.serial} deleted`,
  );
  refresh();
  return { ok: true };
}

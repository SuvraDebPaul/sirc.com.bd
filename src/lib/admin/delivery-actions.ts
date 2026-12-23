// src/lib/admin/delivery-actions.ts
// Delivery challans against a sales order. Staff create, edit (until delivered), dispatch,
// mark delivered and cancel; only admins delete. Quantities can never exceed what's left
// on the order, and the order's status follows its challans (see fulfilment.ts). Dispatching
// takes the goods out of stock; too little stock is only a warning, on the page.
"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { serialList } from "@/lib/deliveries/form";
import { normalisePhone, optionalText } from "@/lib/forms/fields";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";
import { dhakaToday } from "@/lib/quotations/dates";
import { splitLines } from "@/lib/quotations/text";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { type DocSaveState, dayField, parsePayload } from "./document-input";
import { orderLines, syncOrderFromDeliveries } from "./fulfilment";
import { nextDocumentNumber } from "./numbering";
import { claimSerials, releaseSerials, StockProblem } from "./stock-serials";

const idSchema = z.string().uuid();
const TX = { maxWait: 10_000, timeout: 20_000 };

const saveSchema = z.object({
  id: z.string().uuid().nullable(),
  orderId: z.string().uuid(),
  date: dayField("Pick the challan date"),
  name: z.string().trim().min(2, "Enter who it goes to").max(120),
  company: optionalText(160),
  phone: z
    .string()
    .trim()
    .min(1, "Enter a contact number")
    .transform((v, ctx) => {
      const n = normalisePhone(v);
      if (!n) {
        ctx.addIssue({ code: "custom", message: "Enter a valid phone number" });
        return z.NEVER;
      }
      return n;
    }),
  address: z.string().trim().min(5, "Enter the delivery address").max(600),
  method: optionalText(80),
  trackingRef: optionalText(80),
  notes: optionalText(1000),
  accessories: optionalText(2000),
  lines: z
    .array(
      z.object({
        orderItemId: z.string().uuid(),
        quantity: z.coerce.number().int().min(0).max(1_000_000),
        inTheBox: z.string().max(3000).default(""),
        serials: z.string().max(8000).default(""),
      }),
    )
    .max(200),
  /** Save and mark it as on its way in one go. */
  dispatch: z.boolean().default(false),
});

export async function saveDelivery(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, saveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;

  const order = await prisma.order.findUnique({
    where: { id: v.orderId },
    select: { id: true, number: true, status: true, customerId: true },
  });
  if (!order) return { error: "This order no longer exists." };
  if (order.status === "CANCELLED")
    return { error: "This order is cancelled: reopen it before delivering." };

  const existing = v.id
    ? await prisma.delivery.findUnique({
        where: { id: v.id },
        select: {
          status: true,
          orderId: true,
          number: true,
          items: { select: { productId: true, serials: true } },
        },
      })
    : null;
  if (v.id && !existing) return { error: "This challan no longer exists." };
  if (existing && existing.orderId !== order.id)
    return { error: "Invalid request." };
  if (
    existing &&
    existing.status !== "DRAFT" &&
    existing.status !== "DISPATCHED"
  )
    return {
      error: `A ${existing.status.toLowerCase()} challan can't be changed.`,
    };

  // Never more than what's left on the order
  const lines = await orderLines(order.id, v.id);
  const items: {
    orderItemId: string;
    productId: string | null;
    position: number;
    name: string;
    model: string | null;
    brand: string | null;
    unit: string | null;
    quantity: number;
    inTheBox: string | null;
    serials: string | null;
  }[] = [];
  for (const [index, l] of lines.entries()) {
    const sent = v.lines.find((x) => x.orderItemId === l.orderItemId);
    if (!sent?.quantity) continue;
    const left = l.ordered - l.delivered;
    if (sent.quantity > left)
      return {
        error: "Please fix the highlighted fields.",
        fieldErrors: {
          lines: `${l.name}: only ${left} left to deliver on this order.`,
        },
      };
    const serials = serialList(sent.serials);
    if (serials.length > sent.quantity)
      return {
        error: "Please fix the highlighted fields.",
        fieldErrors: {
          lines: `${l.name}: ${serials.length} serial numbers for ${sent.quantity} unit${sent.quantity === 1 ? "" : "s"}.`,
        },
      };
    items.push({
      orderItemId: l.orderItemId,
      productId: l.productId,
      position: index,
      name: l.name,
      model: l.model || null,
      brand: l.brand || null,
      unit: l.unit || null,
      quantity: sent.quantity,
      inTheBox: splitLines(sent.inTheBox).join("\n") || null,
      serials: serials.length ? serials.join("\n") : null,
    });
  }
  if (!items.length)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: { lines: "Enter the quantity going out on this challan." },
    };

  const data = {
    date: new Date(`${v.date}T00:00:00Z`),
    name: v.name,
    company: v.company ?? null,
    phone: v.phone,
    address: v.address,
    method: v.method ?? null,
    trackingRef: v.trackingRef ?? null,
    notes: v.notes ?? null,
    accessories: splitLines(v.accessories ?? null).join("\n") || null,
  };
  const dispatchNow = v.dispatch && (!existing || existing.status === "DRAFT");

  let saved: { id: string; number: string } | null = null;
  const serialProblem = (e: StockProblem): DocSaveState => ({
    error: "Please fix the highlighted fields.",
    fieldErrors: { lines: e.message },
  });
  if (existing && v.id) {
    const id = v.id;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.deliveryItem.deleteMany({ where: { deliveryId: id } });
        await tx.delivery.update({
          where: { id },
          data: {
            ...data,
            ...(dispatchNow
              ? { status: "DISPATCHED", dispatchedAt: new Date() }
              : {}),
            items: { create: items },
          },
        });
        await claimSerials(tx, id, items, existing.items);
      }, TX);
    } catch (e) {
      if (e instanceof StockProblem) return serialProblem(e);
      throw e;
    }
    saved = { id, number: existing.number };
    await logActivity(
      "DELIVERY",
      v.id,
      staff.id,
      "edited",
      dispatchNow ? "Challan updated and dispatched" : "Challan updated",
    );
  } else {
    for (let attempt = 0; attempt < 3 && !saved; attempt++) {
      try {
        const number = await nextDocumentNumber("delivery");
        saved = await prisma.$transaction(async (tx) => {
          const made = await tx.delivery.create({
            select: { id: true, number: true },
            data: {
              ...data,
              number,
              orderId: order.id,
              customerId: order.customerId,
              createdById: staff.id,
              ...(dispatchNow
                ? { status: "DISPATCHED", dispatchedAt: new Date() }
                : {}),
              items: { create: items },
            },
          });
          await claimSerials(tx, made.id, items);
          return made;
        }, TX);
      } catch (e) {
        if (e instanceof StockProblem) return serialProblem(e);
        if (!isUniqueClash(e)) throw e;
      }
    }
    if (!saved) return { error: "Couldn't number the challan. Try again." };
    const units = items.reduce((n, i) => n + i.quantity, 0);
    await logActivity(
      "DELIVERY",
      saved.id,
      staff.id,
      "created",
      `Challan for order ${order.number}: ${units} unit${units === 1 ? "" : "s"}${dispatchNow ? ", dispatched" : ""}`,
    );
    await logActivity(
      "ORDER",
      order.id,
      staff.id,
      "delivery",
      `Delivery challan ${saved.number} ${dispatchNow ? "dispatched" : "prepared"}`,
    );
    if (order.customerId)
      await logActivity(
        "CUSTOMER",
        order.customerId,
        staff.id,
        "delivery",
        `Delivery challan ${saved.number} for order ${order.number}`,
      );
  }
  await syncOrderFromDeliveries(order.id, staff.id, `challan ${saved.number}`);
  redirect(`/admin/deliveries/${saved.id}?saved=1`);
}

/* --------------------------------------------------------------- status */

async function load(id: string) {
  if (!idSchema.safeParse(id).success) return null;
  return prisma.delivery.findUnique({
    where: { id },
    select: { id: true, number: true, status: true, orderId: true },
  });
}

export async function dispatchDelivery(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  const d = await load(id);
  if (!d) return { error: "This challan no longer exists." };
  if (d.status !== "DRAFT")
    return { error: "Only a draft challan can be dispatched." };
  const { count } = await prisma.delivery.updateMany({
    where: { id, status: "DRAFT" },
    data: { status: "DISPATCHED", dispatchedAt: new Date() },
  });
  if (!count) return { error: "Someone else just changed this challan." };
  await logActivity("DELIVERY", id, staff.id, "status", "Draft → Dispatched");
  await logActivity(
    "ORDER",
    d.orderId,
    staff.id,
    "delivery",
    `Delivery challan ${d.number} dispatched`,
  );
  await syncOrderFromDeliveries(d.orderId, staff.id, `challan ${d.number}`);
  refresh();
  return { ok: true };
}

const deliveredSchema = z.object({
  id: idSchema,
  receivedBy: optionalText(120),
  deliveredOn: dayField("Pick the day it was received"),
});

export async function markDelivered(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const staff = await requireStaff();
  const parsed = deliveredSchema.safeParse({
    id: formData.get("id"),
    receivedBy: String(formData.get("receivedBy") ?? ""),
    deliveredOn: String(formData.get("deliveredOn") ?? ""),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Invalid request." };
  const v = parsed.data;
  if (v.deliveredOn > dhakaToday())
    return { error: "The delivery day can't be in the future." };
  const d = await load(v.id);
  if (!d) return { error: "This challan no longer exists." };
  if (d.status !== "DRAFT" && d.status !== "DISPATCHED")
    return { error: "This challan is already closed." };
  const { count } = await prisma.delivery.updateMany({
    where: { id: d.id, status: d.status },
    data: {
      status: "DELIVERED",
      deliveredAt: new Date(`${v.deliveredOn}T12:00:00+06:00`),
      receivedBy: v.receivedBy ?? null,
      ...(d.status === "DRAFT" ? { dispatchedAt: new Date() } : {}),
    },
  });
  if (!count) return { error: "Someone else just changed this challan." };
  const who = v.receivedBy ? `, received by ${v.receivedBy}` : "";
  await logActivity("DELIVERY", d.id, staff.id, "status", `Delivered${who}`);
  await logActivity(
    "ORDER",
    d.orderId,
    staff.id,
    "delivery",
    `Delivery challan ${d.number} delivered${who}`,
  );
  await syncOrderFromDeliveries(d.orderId, staff.id, `challan ${d.number}`);
  refresh();
  return { ok: true };
}

export async function cancelDelivery(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  const d = await load(id);
  if (!d) return { error: "This challan no longer exists." };
  if (d.status !== "DRAFT" && d.status !== "DISPATCHED")
    return { error: "A delivered challan can't be cancelled." };
  await prisma.$transaction(async (tx) => {
    await tx.delivery.update({ where: { id }, data: { status: "CANCELLED" } });
    await releaseSerials(tx, id);
  }, TX);
  await logActivity("DELIVERY", id, staff.id, "status", "Cancelled");
  await logActivity(
    "ORDER",
    d.orderId,
    staff.id,
    "delivery",
    `Delivery challan ${d.number} cancelled: its items are back to deliver`,
  );
  await syncOrderFromDeliveries(
    d.orderId,
    staff.id,
    `challan ${d.number} cancelled`,
  );
  refresh();
  return { ok: true };
}

/** Admins only. The order's status steps back if this challan had moved it. */
export async function deleteDelivery(id: string): Promise<AdminActionState> {
  const staff = await requireAdmin();
  const d = await load(id);
  if (!d) return { error: "This challan no longer exists." };
  await prisma.$transaction(async (tx) => {
    await releaseSerials(tx, id);
    await tx.delivery.delete({ where: { id } });
  }, TX);
  await logActivity(
    "ORDER",
    d.orderId,
    staff.id,
    "delivery",
    `Delivery challan ${d.number} deleted`,
  );
  await syncOrderFromDeliveries(
    d.orderId,
    staff.id,
    `challan ${d.number} deleted`,
  );
  redirect(`/admin/orders/${d.orderId}`);
}

// src/lib/admin/sales/delivery-actions.ts
// Delivery challans against a sales order, or for repaired equipment going back without one
// (free, or not repaired). Marking one delivered also returns the repair jobs on it. Staff create, edit (until delivered), dispatch,
// mark delivered and cancel; only admins delete. Quantities can never exceed what's left
// on the order, and the order's status follows its challans (see fulfilment.ts). Dispatching
// takes the goods out of stock; too little stock is only a warning, on the page.
"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  repairLine,
  repairsToReturn,
  returnWithChallan,
} from "@/lib/admin/after-sales/repairs";
import { voidDeliveryWarranties } from "@/lib/admin/after-sales/warranties";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { logActivities, logActivity } from "@/lib/admin/shared/activity-log";
import {
  type DocSaveState,
  dayField,
  parsePayload,
} from "@/lib/admin/shared/document-input";
import { nextDocumentNumber, withNumber } from "@/lib/admin/shared/numbering";
import { hold, inTurn, refuse, refuseField } from "@/lib/admin/shared/turns";
import type { Db } from "@/lib/admin/stock/stock-levels";
import {
  claimSerials,
  releaseSerials,
  StockProblem,
} from "@/lib/admin/stock/stock-serials";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { dayDate, dhakaToday } from "@/lib/dates";
import { serialList } from "@/lib/deliveries/form";
import { splitLines } from "@/lib/documents/text";
import { idSchema, optionalText } from "@/lib/forms/fields";
import { normalisePhone } from "@/lib/forms/phone";
import { TO_FIX } from "@/lib/forms/to-fix";
import { emailOrderStatus, sendLater } from "@/lib/mail/alerts";
import { prisma } from "@/lib/prisma";
import { serialKey } from "@/lib/stock/stock";
import {
  type OrderLine,
  orderLines,
  type RepairPiece,
  syncOrderFromDeliveries,
} from "./fulfilment";

const saveSchema = z.object({
  id: z.string().uuid().nullable(),
  /** Null: the lines are repair jobs going back without a sales order. */
  orderId: z.string().uuid().nullable(),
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
        lineId: z.string().uuid(),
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

  let saved: SavedChallan | { refused: DocSaveState };
  try {
    saved = await withNumber("delivery", () =>
      inTurn((tx) => writeChallan(tx, v, staff.id)),
    );
  } catch (e) {
    if (e instanceof StockProblem)
      return {
        error: TO_FIX,
        fieldErrors: { lines: e.message },
      };
    throw e;
  }
  if ("refused" in saved) return saved.refused;

  const { id, number, order, customerId, units, dispatched } = saved;
  const by = { staffId: staff.id };
  await logActivities(
    v.id
      ? [
          {
            ...by,
            subjectType: "DELIVERY",
            subjectId: id,
            action: "edited",
            detail: dispatched
              ? "Challan updated and dispatched"
              : "Challan updated",
          },
        ]
      : [
          {
            ...by,
            subjectType: "DELIVERY",
            subjectId: id,
            action: "created",
            detail: `Challan for ${order ? `order ${order.number}` : "repaired equipment"}: ${units} unit${units === 1 ? "" : "s"}${dispatched ? ", dispatched" : ""}`,
          },
          ...(order
            ? [
                {
                  ...by,
                  subjectType: "ORDER" as const,
                  subjectId: order.id,
                  action: "delivery",
                  detail: `Delivery challan ${number} ${dispatched ? "dispatched" : "prepared"}`,
                },
              ]
            : []),
          ...saved.repairs.map((subjectId) => ({
            ...by,
            subjectType: "REPAIR" as const,
            subjectId,
            action: "delivery",
            detail: `Delivery challan ${number} prepared`,
          })),
          ...(customerId
            ? [
                {
                  ...by,
                  subjectType: "CUSTOMER" as const,
                  subjectId: customerId,
                  action: "delivery",
                  detail: `Delivery challan ${number} for ${order ? `order ${order.number}` : "repaired equipment"}`,
                },
              ]
            : []),
        ],
  );
  if (order && saved.moved) tellCustomer(order.id);
  redirect(`/admin/deliveries/${id}?saved=1`);
}

const tellCustomer = (orderId: string) =>
  sendLater(() => emailOrderStatus(orderId));

type SavedChallan = {
  id: string;
  number: string;
  order: { id: string; number: string } | null;
  customerId: string | null;
  /** The repair jobs on it. */
  repairs: string[];
  units: number;
  dispatched: boolean;
  /** The order's status changed with it. */
  moved: boolean;
};

/** The repair jobs going out on a line: those whose serial number was entered first. */
function pickRepairs(l: OrderLine, quantity: number, serials: string[]) {
  const here = l.repairs.filter((r) => !r.away);
  const entered = new Set(serials.map(serialKey));
  const has = (r: RepairPiece) =>
    r.serial !== null && entered.has(serialKey(r.serial));
  const ready = here
    .filter((r) => r.ready)
    .sort((a, b) => Number(has(b)) - Number(has(a)));
  const early = here.find((r) => !r.ready);
  if (early && quantity > ready.length)
    refuseField(
      "lines",
      `Repair job ${early.number} isn't finished yet. Record on it how the repair ended first.`,
    );
  return ready.slice(0, quantity).map((r) => r.id);
}

/** The lines of a challan without a sales order: one per repair job. */
async function returnLines(tx: Db, v: z.infer<typeof saveSchema>) {
  const [first] = v.lines;
  await tx.$queryRaw`SELECT id FROM repair_jobs WHERE id = ANY(${v.lines.map((l) => l.lineId)}) ORDER BY id FOR UPDATE`;
  const rows = await repairsToReturn(
    v.id ? { delivery: v.id } : { job: first?.lineId ?? "" },
    tx,
  );
  if (!rows.length)
    refuse(
      "This equipment can't go on this challan any more. Reload the page.",
    );
  return { customerId: rows[0].customerId, lines: rows.map(repairLine) };
}

/** Checks the challan against what's left on the order, and saves it, with the order held. */
async function writeChallan(
  tx: Db,
  v: z.infer<typeof saveSchema>,
  staffId: string,
): Promise<SavedChallan> {
  if (v.orderId) await hold(tx, "order", v.orderId);
  const order = v.orderId
    ? await tx.order.findUnique({
        where: { id: v.orderId },
        select: { id: true, number: true, status: true, customerId: true },
      })
    : null;
  if (v.orderId && !order) refuse("This order no longer exists.");
  if (order?.status === "CANCELLED")
    refuse("This order is cancelled: reopen it before delivering.");
  const existing = v.id
    ? await tx.delivery.findUnique({
        where: { id: v.id },
        select: {
          status: true,
          orderId: true,
          items: { select: { productId: true, serials: true } },
        },
      })
    : null;
  if (v.id && !existing) refuse("This challan no longer exists.");
  if (existing && existing.orderId !== v.orderId) refuse("Invalid request.");
  if (
    existing &&
    existing.status !== "DRAFT" &&
    existing.status !== "DISPATCHED"
  )
    refuse(`A ${existing.status.toLowerCase()} challan can't be changed.`);

  // Never more than what's left on the order
  const { lines, customerId } = order
    ? {
        lines: await orderLines(order.id, v.id, tx),
        customerId: order.customerId,
      }
    : await returnLines(tx, v);
  const repairs = new Map<string, string[]>();
  const items = lines.flatMap((l, position) => {
    const sent = v.lines.find((x) => x.lineId === l.orderItemId);
    if (!sent?.quantity) return [];
    const left = l.ordered - l.delivered;
    if (sent.quantity > left)
      refuseField(
        "lines",
        `${l.name}: only ${left} left to deliver${order ? " on this order" : ""}.`,
      );
    const serials = serialList(sent.serials);
    if (serials.length > sent.quantity)
      refuseField(
        "lines",
        `${l.name}: ${serials.length} serial numbers for ${sent.quantity} unit${sent.quantity === 1 ? "" : "s"}.`,
      );
    const id = randomUUID();
    repairs.set(id, pickRepairs(l, sent.quantity, serials));
    return [
      {
        id,
        orderItemId: order ? l.orderItemId : null,
        productId: l.productId,
        position,
        name: l.name,
        model: l.model || null,
        brand: l.brand || null,
        unit: l.unit || null,
        quantity: sent.quantity,
        inTheBox: splitLines(sent.inTheBox).join("\n") || null,
        serials: serials.length ? serials.join("\n") : null,
      },
    ];
  });
  if (!items.length)
    refuseField("lines", "Enter the quantity going out on this challan.");

  const dispatched = v.dispatch && (!existing || existing.status === "DRAFT");
  const data = {
    date: dayDate(v.date),
    name: v.name,
    company: v.company ?? null,
    phone: v.phone,
    address: v.address,
    method: v.method ?? null,
    trackingRef: v.trackingRef ?? null,
    notes: v.notes ?? null,
    accessories: splitLines(v.accessories ?? null).join("\n") || null,
    ...(dispatched
      ? { status: "DISPATCHED" as const, dispatchedAt: new Date() }
      : {}),
    items: { create: items },
  };
  const select = { id: true, number: true } as const;
  if (v.id) await tx.deliveryItem.deleteMany({ where: { deliveryId: v.id } });
  const row = v.id
    ? await tx.delivery.update({ where: { id: v.id }, data, select })
    : await tx.delivery.create({
        data: {
          ...data,
          number: await nextDocumentNumber("delivery", tx),
          orderId: v.orderId,
          customerId,
          createdById: staffId,
        },
        select,
      });
  for (const [deliveryItemId, ids] of repairs)
    if (ids.length)
      await tx.repairJob.updateMany({
        where: { id: { in: ids } },
        data: { deliveryItemId },
      });
  await claimSerials(tx, row.id, items, existing?.items);
  return {
    ...row,
    order,
    customerId,
    repairs: [...repairs.values()].flat(),
    units: items.reduce((n, i) => n + i.quantity, 0),
    dispatched,
    moved: order
      ? await syncOrderFromDeliveries(
          tx,
          order.id,
          staffId,
          `challan ${row.number}`,
        )
      : false,
  };
}

/* --------------------------------------------------------------- status */

async function load(id: string) {
  if (!idSchema.safeParse(id).success) return null;
  return prisma.delivery.findUnique({
    where: { id },
    select: {
      id: true,
      number: true,
      status: true,
      orderId: true,
      name: true,
    },
  });
}

/** Changes a challan and its order's status together, with the order held. */
async function moveChallan(
  d: { orderId: string | null },
  staffId: string,
  because: string,
  change: (tx: Db) => Promise<{ count: number }>,
): Promise<AdminActionState> {
  const done = await inTurn(async (tx) => {
    if (d.orderId) await hold(tx, "order", d.orderId);
    const { count } = await change(tx);
    if (!count) refuse("Someone else just changed this challan.");
    return {
      moved: d.orderId
        ? await syncOrderFromDeliveries(tx, d.orderId, staffId, because)
        : false,
    };
  });
  if ("refused" in done) return { error: done.refused.error };
  if (d.orderId && done.moved) tellCustomer(d.orderId);
  return { ok: true };
}

/** Notes it on the sales order, when there is one. */
async function logOrder(
  d: { orderId: string | null },
  staffId: string,
  detail: string,
) {
  if (d.orderId)
    await logActivity("ORDER", d.orderId, staffId, "delivery", detail);
}

export async function dispatchDelivery(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  const d = await load(id);
  if (!d) return { error: "This challan no longer exists." };
  if (d.status !== "DRAFT")
    return { error: "Only a draft challan can be dispatched." };
  const moved = await moveChallan(d, staff.id, `challan ${d.number}`, (tx) =>
    tx.delivery.updateMany({
      where: { id, status: "DRAFT" },
      data: { status: "DISPATCHED", dispatchedAt: new Date() },
    }),
  );
  if (moved.error) return moved;
  await logActivity("DELIVERY", id, staff.id, "status", "Draft → Dispatched");
  await logOrder(d, staff.id, `Delivery challan ${d.number} dispatched`);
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
  const moved = await moveChallan(
    d,
    staff.id,
    `challan ${d.number}`,
    async (tx) => {
      const changed = await tx.delivery.updateMany({
        where: { id: d.id, status: d.status },
        data: {
          status: "DELIVERED",
          deliveredAt: new Date(`${v.deliveredOn}T12:00:00+06:00`),
          receivedBy: v.receivedBy ?? null,
          ...(d.status === "DRAFT" ? { dispatchedAt: new Date() } : {}),
        },
      });
      if (changed.count)
        await returnWithChallan(
          tx,
          d,
          { on: v.deliveredOn, by: v.receivedBy ?? d.name },
          staff.id,
        );
      return changed;
    },
  );
  if (moved.error) return moved;
  const who = v.receivedBy ? `, received by ${v.receivedBy}` : "";
  await logActivity("DELIVERY", d.id, staff.id, "status", `Delivered${who}`);
  await logOrder(d, staff.id, `Delivery challan ${d.number} delivered${who}`);
  refresh();
  return { ok: true };
}

export async function cancelDelivery(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  const d = await load(id);
  if (!d) return { error: "This challan no longer exists." };
  if (d.status !== "DRAFT" && d.status !== "DISPATCHED")
    return { error: "A delivered challan can't be cancelled." };
  const moved = await moveChallan(
    d,
    staff.id,
    `challan ${d.number} cancelled`,
    async (tx) => {
      const changed = await tx.delivery.updateMany({
        where: { id, status: d.status },
        data: { status: "CANCELLED" },
      });
      if (changed.count) {
        await releaseSerials(tx, id);
        await tx.repairJob.updateMany({
          where: { deliveryItem: { deliveryId: id } },
          data: { deliveryItemId: null },
        });
        await voidDeliveryWarranties(tx, d, staff.id, "cancelled");
      }
      return changed;
    },
  );
  if (moved.error) return moved;
  await logActivity("DELIVERY", id, staff.id, "status", "Cancelled");
  await logOrder(
    d,
    staff.id,
    `Delivery challan ${d.number} cancelled: its items are back to deliver`,
  );
  refresh();
  return { ok: true };
}

/** Admins only. The order's status steps back if this challan had moved it. */
export async function deleteDelivery(id: string): Promise<AdminActionState> {
  const staff = await requireAdmin();
  const d = await load(id);
  if (!d) return { error: "This challan no longer exists." };
  const moved = await moveChallan(
    d,
    staff.id,
    `challan ${d.number} deleted`,
    async (tx) => {
      await releaseSerials(tx, id);
      await voidDeliveryWarranties(tx, d, staff.id, "deleted");
      return tx.delivery.deleteMany({ where: { id } });
    },
  );
  if (moved.error) return moved;
  await logOrder(d, staff.id, `Delivery challan ${d.number} deleted`);
  redirect(d.orderId ? `/admin/orders/${d.orderId}` : "/admin/deliveries");
}

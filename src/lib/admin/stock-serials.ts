// src/lib/admin/stock-serials.ts
// Moves individual units (serial numbers) between purchases, the shelf, challans and returns,
// and records stock changes. Everything takes the transaction to run in. Not a "use server"
// file: callers check the session.
import "server-only";
import { formatDay } from "@/lib/quotations/dates";
import {
  MAX_SERIAL,
  repeatedSerial,
  serialKeys,
  stockReasonName,
} from "@/lib/stock/stock";
import type { StockReason } from "../../../generated/prisma/enums";
import { type Db, levelOf, onShelf, stockLevels } from "./stock-levels";

/** A problem to show on the form; thrown so the transaction is undone. */
export class StockProblem extends Error {}

const unitSelect = {
  id: true,
  serial: true,
  purchaseId: true,
  addedById: true,
  deliveryId: true,
  removedById: true,
  purchase: { select: { number: true, status: true } },
  delivery: { select: { number: true, status: true } },
  removedBy: { select: { reason: true, date: true } },
} as const;

const unitsOf = (db: Db, productId: string, serials: string[]) =>
  db.stockSerial.findMany({
    where: { productId, serial: { in: serials } },
    select: unitSelect,
  });

type Unit = Awaited<ReturnType<typeof unitsOf>>[number];

const takenOut = (u: Unit) =>
  u.removedBy
    ? `${stockReasonName[u.removedBy.reason].toLowerCase()}, ${formatDay(u.removedBy.date)}`
    : "taken out";

/** Checks a typed list: no repeats, sensible length. */
export function readSerials(text: string, name: string) {
  const keys = serialKeys(text);
  const twice = repeatedSerial(keys);
  if (twice) throw new StockProblem(`${name}: ${twice} is entered twice.`);
  const long = keys.find((k) => k.length > MAX_SERIAL);
  if (long)
    throw new StockProblem(
      `${name}: put each serial number on its own line (${long.slice(0, 30)}…).`,
    );
  return keys;
}

/* ------------------------------------------------------------ challans */

/**
 * Takes a challan's units off it: back on the shelf, or forgotten if this challan was the only
 * place they were ever seen.
 */
export async function releaseSerials(db: Db, deliveryId: string) {
  await db.stockSerial.deleteMany({
    where: { deliveryId, purchaseId: null, addedById: null },
  });
  await db.stockSerial.updateMany({
    where: { deliveryId },
    data: { deliveryId: null },
  });
}

/**
 * Puts the serial numbers typed on a challan's lines against it, replacing what was there.
 * Only products that follow serial numbers. An unknown one is accepted (its purchase may not
 * be entered yet); one that's with another customer or was taken out isn't. `before` is what
 * the lines said until now: a unit the customer has since returned stays where it is.
 */
export async function claimSerials(
  db: Db,
  deliveryId: string,
  items: { productId: string | null; name: string; serials: string | null }[],
  before: { productId: string | null; serials: string | null }[] = [],
) {
  const ids = [
    ...new Set(items.flatMap((i) => (i.productId ? [i.productId] : []))),
  ];
  const followed = ids.length
    ? await db.product.findMany({
        where: { id: { in: ids }, serialsSince: { not: null } },
        select: { id: true },
      })
    : [];
  const mine = new Set(
    (
      await db.stockSerial.findMany({
        where: { deliveryId },
        select: { serial: true, productId: true },
      })
    ).map((u) => `${u.productId} ${u.serial}`),
  );
  await releaseSerials(db, deliveryId);
  for (const { id: productId } of followed) {
    const lines = items.filter((i) => i.productId === productId);
    const name = lines[0].name;
    const keys = readSerials(
      lines.map((l) => l.serials ?? "").join("\n"),
      name,
    );
    if (!keys.length) continue;
    const all = await unitsOf(db, productId, keys);
    const was = new Set(
      before
        .filter((b) => b.productId === productId)
        .flatMap((b) => serialKeys(b.serials)),
    );
    const returned = (serial: string) =>
      was.has(serial) && !mine.has(`${productId} ${serial}`);
    const known = all.filter((u) => !returned(u.serial));
    for (const u of known) {
      if (u.deliveryId)
        throw new StockProblem(
          `${name}: ${u.serial} is already on challan ${u.delivery?.number}. If it came back, record the customer return in Stock first.`,
        );
      if (u.removedById)
        throw new StockProblem(
          `${name}: ${u.serial} was taken out of stock (${takenOut(u)}). Count it back in first.`,
        );
    }
    await db.stockSerial.updateMany({
      where: { id: { in: known.map((u) => u.id) } },
      data: { deliveryId },
    });
    const have = new Set(all.map((u) => u.serial));
    await db.stockSerial.createMany({
      data: keys
        .filter((serial) => !have.has(serial))
        .map((serial) => ({ productId, serial, deliveryId })),
    });
  }
}

/* ----------------------------------------------------------- purchases */

/**
 * The serial numbers that arrived on a purchase, for one product. The list replaces the units
 * still here; units already delivered or taken out stay as they are.
 */
export async function setPurchaseSerials(
  db: Db,
  purchaseId: string,
  product: { id: string; name: string; quantity: number },
  text: string,
) {
  const keys = readSerials(text, product.name);
  const mine = await db.stockSerial.findMany({
    where: { purchaseId, productId: product.id },
    select: { id: true, serial: true, deliveryId: true, removedById: true },
  });
  const gone = mine.filter((u) => u.deliveryId || u.removedById);
  const goneKeys = new Set(gone.map((u) => u.serial));
  const list = keys.filter((k) => !goneKeys.has(k));
  if (list.length + gone.length > product.quantity)
    throw new StockProblem(
      `${product.name}: ${list.length + gone.length} serial numbers for ${product.quantity} unit${product.quantity === 1 ? "" : "s"}.`,
    );
  const had = new Set(mine.map((u) => u.serial));
  const fresh = list.filter((k) => !had.has(k));
  const elsewhere = await unitsOf(db, product.id, fresh);
  for (const u of elsewhere) {
    if (u.purchaseId)
      throw new StockProblem(
        `${product.name}: ${u.serial} already came in on ${u.purchase?.number}.`,
      );
    if (u.addedById)
      throw new StockProblem(
        `${product.name}: ${u.serial} is already in stock from a count or return.`,
      );
  }
  // First seen on a challan, before the purchase was entered: this is where it came from
  await db.stockSerial.updateMany({
    where: { id: { in: elsewhere.map((u) => u.id) } },
    data: { purchaseId },
  });
  await db.stockSerial.deleteMany({
    where: {
      purchaseId,
      productId: product.id,
      deliveryId: null,
      removedById: null,
      serial: { notIn: list },
    },
  });
  const known = new Set(elsewhere.map((u) => u.serial));
  await db.stockSerial.createMany({
    data: fresh
      .filter((serial) => !known.has(serial))
      .map((serial) => ({ productId: product.id, serial, purchaseId })),
  });
  return list.length + gone.length;
}

/** After a purchase is edited or deleted: forget units of products it no longer has. */
export async function dropPurchaseSerials(
  db: Db,
  purchaseId: string,
  keepProductIds: string[] = [],
) {
  const { count } = await db.stockSerial.deleteMany({
    where: {
      purchaseId,
      productId: { notIn: keepProductIds },
      deliveryId: null,
      removedById: null,
    },
  });
  return count;
}

/* ------------------------------------------------------- stock changes */

export type StockChange = {
  product: { id: string; name: string; serials: boolean };
  reason: StockReason;
  date: Date;
  /** COUNT: units on the shelf now. Otherwise: units added or taken out. */
  units: number;
  unitCost: number | null;
  serials: string;
  notes: string | null;
  staffId: string;
  /** The credit note it comes with. */
  creditNoteId?: string;
};

/** Records a count, return or loss; returns the stock before and after. */
export async function changeStock(db: Db, c: StockChange) {
  const before = levelOf(
    await stockLevels([c.product.id], db),
    c.product.id,
  ).onHand;
  const quantity =
    c.reason === "COUNT"
      ? c.units - before
      : c.reason === "RETURN"
        ? c.units
        : -c.units;
  const name = c.product.name;
  const keys = c.product.serials ? readSerials(c.serials, name) : [];
  if (keys.length > c.units)
    throw new StockProblem(
      `${keys.length} serial numbers for ${c.units} unit${c.units === 1 ? "" : "s"}.`,
    );
  const change = await db.stockAdjustment.create({
    data: {
      productId: c.product.id,
      reason: c.reason,
      date: c.date,
      quantity,
      unitCost: quantity > 0 ? c.unitCost : null,
      serials: keys.join("\n") || null,
      notes: c.notes,
      staffId: c.staffId,
      creditNoteId: c.creditNoteId,
    },
    select: { id: true },
  });
  if (c.product.serials) {
    const known = await unitsOf(db, c.product.id, keys);
    const find = (k: string) => known.find((u) => u.serial === k);
    const free = (u: Unit) =>
      !u.deliveryId &&
      !u.removedById &&
      (!u.purchaseId || u.purchase?.status === "RECEIVED");

    if (c.reason === "COUNT" || c.reason === "RETURN") {
      for (const u of known) {
        if (c.reason === "COUNT" && u.deliveryId)
          throw new StockProblem(
            u.delivery?.status === "DRAFT"
              ? `${u.serial} is picked for challan ${u.delivery.number}. Count it, but leave it off the list.`
              : `${u.serial} went out on challan ${u.delivery?.number}. Record it as a customer return first.`,
          );
        if (c.reason === "RETURN" && free(u))
          throw new StockProblem(`${u.serial} is already in stock.`);
        if (c.reason === "RETURN" && u.delivery?.status === "DRAFT")
          throw new StockProblem(
            `${u.serial} hasn't left yet: it's on draft challan ${u.delivery.number}.`,
          );
        if (u.purchaseId && u.purchase?.status !== "RECEIVED" && !u.deliveryId)
          throw new StockProblem(
            `${u.serial} is on ${u.purchase?.number}, which isn't marked received.`,
          );
      }
      // Newly on the shelf: back from a customer, found again, or never seen before
      const back = known.filter((u) => !free(u));
      await db.stockSerial.updateMany({
        where: { id: { in: back.map((u) => u.id) } },
        data: { deliveryId: null, removedById: null, addedById: change.id },
      });
      await db.stockSerial.createMany({
        data: keys
          .filter((k) => !find(k))
          .map((serial) => ({
            productId: c.product.id,
            serial,
            addedById: change.id,
          })),
      });
      // A count lists everything on the shelf: units that weren't there are out
      if (c.reason === "COUNT")
        await db.stockSerial.updateMany({
          where: {
            productId: c.product.id,
            serial: { notIn: keys },
            ...onShelf,
          },
          data: { removedById: change.id },
        });
    } else {
      const missing = keys.find((k) => {
        const u = find(k);
        return !u || !free(u);
      });
      if (missing)
        throw new StockProblem(
          `${missing} isn't in stock. Pick it from the list.`,
        );
      await db.stockSerial.updateMany({
        where: { id: { in: known.map((u) => u.id) } },
        data: { removedById: change.id },
      });
    }
  }
  return { before, after: before + quantity };
}

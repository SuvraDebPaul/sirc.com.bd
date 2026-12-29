// src/lib/admin/shared/turns.ts
// Saves about the same money or goods take turns: what's left to pay, to refund or to deliver
// is read and used inside one transaction, while the customer, supplier or order is held. So
// two people saving together can't both use it, and a save happens completely or not at all.
import { TO_FIX } from "@/lib/forms/to-fix";
import "server-only";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { prisma } from "@/lib/prisma";
import type { DocSaveState } from "./document-input";

export const TX = { maxWait: 10_000, timeout: 25_000 };

/** Thrown inside a transaction: undoes it, and is what the person sees. */
export class Refused extends Error {
  constructor(readonly state: DocSaveState & { error: string }) {
    super(state.error);
  }
}

export function refuse(error: string): never {
  throw new Refused({ error });
}

export function refuseField(field: string, message: string): never {
  throw new Refused({
    error: TO_FIX,
    fieldErrors: { [field]: message },
  });
}

/**
 * Waits for its turn with this record and holds it until the transaction ends. Always hold a
 * customer or supplier before any of their documents, so two saves never wait for each other.
 */
export async function hold(
  db: Db,
  what: "customer" | "supplier" | "order",
  id: string,
) {
  // NO KEY: other documents can still be linked to it meanwhile
  if (what === "customer")
    await db.$queryRaw`SELECT id FROM customers WHERE id = ${id} FOR NO KEY UPDATE`;
  else if (what === "supplier")
    await db.$queryRaw`SELECT id FROM suppliers WHERE id = ${id} FOR NO KEY UPDATE`;
  else
    await db.$queryRaw`SELECT id FROM orders WHERE id = ${id} FOR NO KEY UPDATE`;
}

/** Runs a save in a transaction; when it's refused, gives the message instead. */
export async function inTurn<T extends object>(
  run: (tx: Db) => Promise<T>,
): Promise<T | { refused: DocSaveState & { error: string } }> {
  try {
    return await prisma.$transaction(run, TX);
  } catch (e) {
    if (e instanceof Refused) return { refused: e.state };
    throw e;
  }
}

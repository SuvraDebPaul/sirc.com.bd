// src/lib/admin/content-links.ts
// Keeps links between back-office content working when a web address changes: industries,
// services and activities refer to solution areas and services by slug.
import "server-only";
import type { Prisma } from "../../../generated/prisma/client";

type Tx = Prisma.TransactionClient;

/** Replaces `from` with `to` in a text[] column of every row that holds it. */
async function renameInArrays(
  tx: Tx,
  table: "industries" | "services",
  column: "services" | "solutions",
  from: string,
  to: string,
) {
  // Table and column names come from the fixed unions above, never from input
  await tx.$executeRawUnsafe(
    `UPDATE "${table}" SET "${column}" = array_replace("${column}", $1, $2) WHERE $1 = ANY("${column}")`,
    from,
    to,
  );
}

/** Industry menu cards and activity links to `${base}/${from}` move to the new address. */
async function renameHighlights(
  tx: Tx,
  base: string,
  from: string,
  to: string,
) {
  await tx.industry.updateMany({
    where: { highlightHref: `${base}/${from}` },
    data: { highlightHref: `${base}/${to}` },
  });
  await tx.fieldActivity.updateMany({
    where: { relatedHref: `${base}/${from}` },
    data: { relatedHref: `${base}/${to}` },
  });
}

export async function renameSolutionLinks(tx: Tx, from: string, to: string) {
  await renameInArrays(tx, "industries", "solutions", from, to);
  await renameInArrays(tx, "services", "solutions", from, to);
  await renameHighlights(tx, "/solutions", from, to);
}

export async function renameServiceLinks(tx: Tx, from: string, to: string) {
  await tx.solution.updateMany({
    where: { coreService: from },
    data: { coreService: to },
  });
  await renameInArrays(tx, "industries", "services", from, to);
  await renameHighlights(tx, "/services", from, to);
}

// src/lib/admin/content-links.ts
// Keeps links between back-office content working when a web address changes: pages refer to
// solution areas, services and categories by their slug.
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

/**
 * A category got another address, or moved: "electrical" or "electrical/clamp-meters".
 * What was below the old address moves along with it.
 */
export async function renameCategoryLinks(tx: Tx, from: string, to: string) {
  const below = `${from}/`;
  await tx.$executeRaw`
    UPDATE industries SET products = (
      SELECT array_agg(
        CASE WHEN ref = ${from} OR starts_with(ref, ${below})
          THEN ${to} || substr(ref, length(${from}) + 1) ELSE ref END ORDER BY n)
      FROM unnest(products) WITH ORDINALITY AS t(ref, n))
    WHERE EXISTS (
      SELECT 1 FROM unnest(products) AS ref
      WHERE ref = ${from} OR starts_with(ref, ${below}))`;

  const [old, now] = [`/category/${from}`, `/category/${to}`];
  await tx.$executeRaw`
    UPDATE industries
    SET "highlightHref" = ${now} || substr("highlightHref", length(${old}) + 1)
    WHERE "highlightHref" = ${old} OR starts_with("highlightHref", ${`${old}/`})`;

  // Solution areas and services only point to main categories
  if (from.includes("/") || to.includes("/")) return;
  await tx.$executeRaw`
    UPDATE solutions
    SET "productCategories" = array_replace("productCategories", ${from}, ${to})
    WHERE ${from} = ANY("productCategories")`;
  await tx.$executeRaw`
    UPDATE services
    SET "productCategories" = array_replace("productCategories", ${from}, ${to})
    WHERE ${from} = ANY("productCategories")`;
  await tx.solution.updateMany({
    where: { highlightCategory: from },
    data: { highlightCategory: to },
  });
}

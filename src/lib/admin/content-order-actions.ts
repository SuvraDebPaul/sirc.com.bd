// src/lib/admin/content-order-actions.ts
// Up/down reordering for back-office lists whose order the website follows
// (solution areas, core services, industries, activities, gallery albums). Staff and admins.
"use server";

import { refresh, updateTag } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { Prisma } from "../../../generated/prisma/client";

/** The table of each kind, and what decides between two with the same place. */
const ORDERED = {
  solutions: { table: "solutions", name: "name" },
  services: { table: "services", name: "title" },
  industries: { table: "industries", name: "name" },
  activities: { table: "field_activities", name: "title" },
  gallery: { table: "gallery_albums", name: "title" },
} as const;

export type OrderedKind = keyof typeof ORDERED;

/**
 * Moves one row up or down, then renumbers the list 1…n so the order stays unambiguous.
 * Straight in the database, so moving a page doesn't count as editing the pages: "Last
 * saved" stays, and nobody with one of them open is told that someone else changed it.
 */
export async function moveContent(
  kind: OrderedKind,
  id: string,
  direction: "up" | "down",
): Promise<void> {
  await requireStaff();
  if (!Object.hasOwn(ORDERED, kind)) return;
  // Names from the fixed list above, never from input
  const table = Prisma.raw(`"${ORDERED[kind].table}"`);
  const name = Prisma.raw(`"${ORDERED[kind].name}"`);
  await prisma.$transaction(async (tx) => {
    const ids = (
      await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM ${table} ORDER BY "sortOrder", ${name} FOR UPDATE`
    ).map((r) => r.id);
    const i = ids.indexOf(id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await tx.$executeRaw`
      UPDATE ${table} AS t SET "sortOrder" = o.n
      FROM unnest(${ids}::text[]) WITH ORDINALITY AS o(id, n)
      WHERE t.id = o.id AND t."sortOrder" <> o.n`;
  });
  updateTag(kind);
  refresh();
}

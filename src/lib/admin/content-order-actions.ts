// src/lib/admin/content-order-actions.ts
// Up/down reordering for back-office lists whose order the website follows
// (solution areas, core services, industries, activities, gallery albums). Staff and admins.
"use server";

import { refresh, updateTag } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export type OrderedKind =
  | "solutions"
  | "services"
  | "industries"
  | "activities"
  | "gallery";

const ORDERED = {
  solutions: {
    ids: () =>
      prisma.solution.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true },
      }),
    set: (id: string, sortOrder: number) =>
      prisma.solution.update({ where: { id }, data: { sortOrder } }),
  },
  services: {
    ids: () =>
      prisma.service.findMany({
        orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
        select: { id: true },
      }),
    set: (id: string, sortOrder: number) =>
      prisma.service.update({ where: { id }, data: { sortOrder } }),
  },
  industries: {
    ids: () =>
      prisma.industry.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true },
      }),
    set: (id: string, sortOrder: number) =>
      prisma.industry.update({ where: { id }, data: { sortOrder } }),
  },
  activities: {
    ids: () =>
      prisma.fieldActivity.findMany({
        orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
        select: { id: true },
      }),
    set: (id: string, sortOrder: number) =>
      prisma.fieldActivity.update({ where: { id }, data: { sortOrder } }),
  },
  gallery: {
    ids: () =>
      prisma.galleryAlbum.findMany({
        orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
        select: { id: true },
      }),
    set: (id: string, sortOrder: number) =>
      prisma.galleryAlbum.update({ where: { id }, data: { sortOrder } }),
  },
} as const;

/** Moves one row up or down, then renumbers the list 1…n so the order stays unambiguous. */
export async function moveContent(
  kind: OrderedKind,
  id: string,
  direction: "up" | "down",
): Promise<void> {
  await requireStaff();
  const { ids, set } = ORDERED[kind];
  const all = await ids();
  const i = all.findIndex((r) => r.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  await prisma.$transaction(all.map((r, n) => set(r.id, n + 1)));
  updateTag(kind);
  refresh();
}

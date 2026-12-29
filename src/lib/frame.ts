// src/lib/frame.ts
// The links and icons around every page: the footer's categories, services and brands.
//
// All ~2,500 pages carry this, so it has a label of its own and is refreshed only when one of
// its links would stop working (lib/admin/catalogue/storefront.ts, website/content-save.ts).
// Something new is in the header's menu and the lists at once, and joins the footer of pages
// already saved when the website is next published.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { label } from "@/lib/catalog/labels";
import { readBrandNames, readDirectory } from "@/lib/catalog/rows";
import { prisma } from "@/lib/prisma";

export async function getFrame() {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.frame);

  const [directory, brands, services] = await Promise.all([
    readDirectory(),
    readBrandNames(),
    prisma.service.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { title: true, slug: true },
    }),
  ]);
  return {
    categories: directory.map(({ name, slug, icon }) => ({ name, slug, icon })),
    brands,
    services,
  };
}

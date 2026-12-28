// src/lib/documents/house.ts
// What every document of ours carries: the company's details, and the letterhead with the
// space to keep clear for it.
import "server-only";
import { siteConfig } from "@/config/site";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import { prisma } from "@/lib/prisma";
import type { QuotationDoc } from "@/lib/quotations/document";
import { getSiteSettings } from "@/lib/settings";

export type DocHouse = Pick<QuotationDoc, "pad" | "letterhead" | "seller">;

export async function documentHouse(): Promise<DocHouse> {
  const [{ contact, company }, page] = await Promise.all([
    getSiteSettings(),
    prisma.siteSettings.findUnique({
      where: { id: 1 },
      select: { padTopMm: true, padBottomMm: true, letterheadUrl: true },
    }),
  ]);
  return {
    pad: { topMm: page?.padTopMm ?? 45, bottomMm: page?.padBottomMm ?? 25 },
    letterhead: page?.letterheadUrl
      ? letterheadImageUrl(page.letterheadUrl)
      : null,
    seller: {
      name: company.legalName || siteConfig.name,
      address: contact.address,
      phone: contact.phoneDisplay,
      email: contact.email,
      website: new URL(siteConfig.url).host,
      tradeLicence: company.tradeLicence,
      whatsapp: contact.whatsapp,
    },
  };
}

// src/lib/documents/house.ts
// What every document of ours carries: the company's details, and the letterhead with the
// space to keep clear for it.
import "server-only";
import { siteConfig } from "@/config/site";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";

export type DocHouse = {
  /** Blank margins for printing on our own pad, in mm. */
  pad: { topMm: number; bottomMm: number };
  /** The uploaded letterhead artwork, ready for the PDF; null uses the built-in drawing. */
  letterhead: string | null;
  seller: {
    name: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    tradeLicence: string;
    whatsapp: string;
  };
};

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

/** "SIRC-Invoice-INV-0000012.pdf"; the one for our printed pad ends in "-without-pad". */
export const docFileName = (paper: string, number: string, pad = false) =>
  `SIRC-${paper}-${number}${pad ? "-without-pad" : ""}.pdf`;

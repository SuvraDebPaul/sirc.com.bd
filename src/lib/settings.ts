// src/lib/settings.ts
// Business details and delivery charges from /admin/settings, for the storefront.
// Cached until the settings are saved again (the "settings" tag), so pages stay static.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  type DeliverySettings,
  defaultDelivery,
  deliveryAreas,
} from "@/config/commerce";
import {
  type CompanyDetails,
  type ContactDetails,
  defaultCompany,
  defaultContact,
  type SocialKey,
  type SocialLink,
  socialNetworks,
  telNumber,
} from "@/config/site";
import { sanitizePairs } from "@/lib/content/pairs";
import { prisma } from "@/lib/prisma";
import type { SiteSettings as SettingsRow } from "../../generated/prisma/client";

export type SiteSettings = {
  contact: ContactDetails;
  company: CompanyDetails;
  delivery: DeliverySettings;
  /** Only the networks with a link. */
  social: SocialLink[];
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** Saved fees and times per area; areas missing from the row keep their defaults. */
export function deliveryFromRow(row: SettingsRow): DeliverySettings {
  const saved = new Map(
    (Array.isArray(row.deliveryZones) ? row.deliveryZones : []).map((z) => {
      const r = asRecord(z);
      return [String(r.id), r] as const;
    }),
  );
  return {
    zones: deliveryAreas.map((area) => {
      const z = saved.get(area.id) ?? {};
      return {
        ...area,
        fee: Number.isFinite(Number(z.fee)) ? Number(z.fee) : area.fee,
        eta: typeof z.eta === "string" && z.eta ? z.eta : area.eta,
      };
    }),
    freeFrom: row.freeDeliveryFrom,
  };
}

/** Company facts as saved (empty values stay empty: they hide that detail). */
export function companyFromRow(row: SettingsRow): CompanyDetails {
  return {
    legalName: row.legalName,
    foundedYear: row.foundedYear,
    mapUrl: row.mapUrl,
    tradeLicence: row.tradeLicence,
    stats: sanitizePairs(row.aboutStats, { max: 6, title: 20, body: 60 }).map(
      (s) => ({ value: s.title, label: s.body }),
    ),
    values: sanitizePairs(row.aboutValues, { max: 8, title: 80, body: 300 }),
  };
}

/** Every network's link ("" when not set). */
export function socialFromRow(row: SettingsRow | null) {
  const saved = asRecord(row?.socialLinks);
  return Object.fromEntries(
    socialNetworks.map((n) => [
      n.key,
      typeof saved[n.key] === "string" ? String(saved[n.key]) : "",
    ]),
  ) as Record<SocialKey, string>;
}

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("max");
  cacheTag("settings");

  const row = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  if (!row)
    return {
      contact: defaultContact,
      company: defaultCompany,
      delivery: defaultDelivery,
      social: [],
    };

  const social = socialFromRow(row);
  return {
    contact: {
      phone: telNumber(row.phone),
      phoneDisplay: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      address: row.address,
      hours: row.hours,
    },
    company: companyFromRow(row),
    delivery: deliveryFromRow(row),
    social: socialNetworks.flatMap((n) =>
      social[n.key] ? [{ ...n, href: social[n.key] }] : [],
    ),
  };
}

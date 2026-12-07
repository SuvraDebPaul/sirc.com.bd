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
  type ContactDetails,
  defaultContact,
  type SocialKey,
  type SocialLink,
  socialNetworks,
  telNumber,
} from "@/config/site";
import { prisma } from "@/lib/prisma";
import type { SiteSettings as SettingsRow } from "../../generated/prisma/client";

export type SiteSettings = {
  contact: ContactDetails;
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
    return { contact: defaultContact, delivery: defaultDelivery, social: [] };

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
    delivery: deliveryFromRow(row),
    social: socialNetworks.flatMap((n) =>
      social[n.key] ? [{ ...n, href: social[n.key] }] : [],
    ),
  };
}

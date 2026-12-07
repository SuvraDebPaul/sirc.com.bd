// src/lib/admin/settings-actions.ts
// Saves /admin/settings: contact details, company facts, delivery charges and social links.
// Admins only. Saving refreshes every storefront page that shows these values.
"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { deliveryAreas } from "@/config/commerce";
import { socialNetworks } from "@/config/site";
import { requireAdmin } from "@/lib/auth/session";
import { parsePairs } from "@/lib/content/pairs";
import { prisma } from "@/lib/prisma";

export type SettingsFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Saved at (ISO), so the form can say "Saved". */
  savedAt?: string;
};

const text = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, `Keep it under ${max} characters`);

const taka = z
  .string()
  .trim()
  .regex(/^\d{1,6}$/, "Enter an amount in taka, e.g. 120")
  .transform(Number);

const link = z
  .string()
  .trim()
  .max(300, "This link is too long")
  .refine(
    (v) => !v || /^https:\/\/\S+$/.test(v),
    "Use the full link, starting with https://",
  );

const schema = z.object({
  phone: text(30, "Enter the phone number").refine(
    (v) => /^\+?[\d\s()-]{7,}$/.test(v) && v.replace(/\D/g, "").length >= 8,
    "Use digits, spaces and dashes, e.g. +880 1335-487308",
  ),
  whatsapp: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .refine(
      (v) => v.length >= 10 && v.length <= 15,
      "Enter the WhatsApp number with the country code, e.g. 8801335487308",
    ),
  email: z.email("Enter a valid email address").trim().toLowerCase().max(120),
  address: text(160, "Enter the address"),
  hours: text(80, "Enter the opening hours"),
  legalName: z.string().trim().max(120, "Keep it under 120 characters"),
  foundedYear: z
    .string()
    .trim()
    .regex(/^(\d{4})?$/, "Enter a year, e.g. 2015, or leave it empty")
    .refine(
      (v) => !v || (Number(v) >= 1900 && Number(v) <= new Date().getFullYear()),
      "Enter a year between 1900 and this year",
    ),
  tradeLicence: z.string().trim().max(80, "Keep it under 80 characters"),
  mapUrl: link,
  aboutStats: z.string().max(10_000).default("[]"),
  aboutValues: z.string().max(20_000).default("[]"),
  freeDeliveryFrom: z
    .string()
    .trim()
    .regex(/^\d{0,7}$/, "Enter an amount in taka, or leave it empty")
    .transform((v) => (v ? Number(v) : null)),
});

/** One fee and delivery time per area, one link per network (fee_dhaka-city, …). */
const perArea = z.object(
  Object.fromEntries(
    deliveryAreas.flatMap((a) => [
      [`fee_${a.id}`, taka],
      [`eta_${a.id}`, text(40, "Enter the delivery time")],
    ]),
  ),
);
const perNetwork = z.object(
  Object.fromEntries(socialNetworks.map((n) => [`social_${n.key}`, link])),
);

export async function saveSettings(
  _prev: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const me = await requireAdmin();
  const raw = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, String(v)]),
  );
  const parsed = schema.safeParse(raw);
  const areas = perArea.safeParse(raw);
  const networks = perNetwork.safeParse(raw);
  if (!parsed.success || !areas.success || !networks.success) {
    const fieldErrors: Record<string, string> = {};
    for (const result of [parsed, areas, networks])
      for (const issue of result.error?.issues ?? [])
        fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;
  const stats = parsePairs(v.aboutStats, { max: 6, title: 20, body: 60 });
  const values = parsePairs(v.aboutValues, { max: 8, title: 80, body: 300 });
  if (!stats || !values)
    return { error: "The About page lists couldn't be read. Try again." };
  if (stats.some((s) => !s.title || !s.body))
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: { aboutStats: "Give every figure a number and a label" },
    };
  if (values.some((s) => !s.title))
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: { aboutValues: "Give every card a title, or remove it" },
    };
  const zone = areas.data as Record<string, string | number>;
  const social = networks.data as Record<string, string>;

  const data = {
    phone: v.phone,
    whatsapp: v.whatsapp,
    email: v.email,
    address: v.address,
    hours: v.hours,
    legalName: v.legalName,
    foundedYear: v.foundedYear,
    tradeLicence: v.tradeLicence,
    mapUrl: v.mapUrl,
    aboutStats: stats,
    aboutValues: values,
    freeDeliveryFrom: v.freeDeliveryFrom,
    deliveryZones: deliveryAreas.map((a) => ({
      id: a.id,
      fee: Number(zone[`fee_${a.id}`]),
      eta: String(zone[`eta_${a.id}`]),
    })),
    socialLinks: Object.fromEntries(
      socialNetworks.map((n) => [n.key, social[`social_${n.key}`] ?? ""]),
    ),
    updatedById: me.id,
  };
  await prisma.siteSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...data },
    update: data,
  });

  updateTag("settings");
  refresh();
  return { ok: true, savedAt: new Date().toISOString() };
}

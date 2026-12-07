// src/lib/admin/settings-actions.ts
// Saves /admin/settings: contact details, delivery charges and social links.
// Admins only. Saving refreshes every storefront page that shows these values.
"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { deliveryAreas } from "@/config/commerce";
import { socialNetworks } from "@/config/site";
import { requireAdmin } from "@/lib/auth/session";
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
  const zone = areas.data as Record<string, string | number>;
  const social = networks.data as Record<string, string>;

  const data = {
    phone: v.phone,
    whatsapp: v.whatsapp,
    email: v.email,
    address: v.address,
    hours: v.hours,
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

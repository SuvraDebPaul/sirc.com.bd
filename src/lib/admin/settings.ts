// src/lib/admin/settings.ts
// The values the /admin/settings form starts from (read fresh, not from the storefront cache).
import "server-only";
import { io } from "next/cache";
import { type DeliverySettings, defaultDelivery } from "@/config/commerce";
import {
  type CompanyDetails,
  defaultCompany,
  defaultContact,
  type SocialKey,
} from "@/config/site";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { companyFromRow, deliveryFromRow, socialFromRow } from "@/lib/settings";

export type SettingsValues = {
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  hours: string;
  delivery: DeliverySettings;
  social: Record<SocialKey, string>;
  company: CompanyDetails;
  updatedAt: Date | null;
  updatedBy: string | null;
};

export async function getSettingsForEdit(): Promise<SettingsValues> {
  await requireAdmin();
  await io();
  const row = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  if (!row) {
    return {
      ...defaultContact,
      phone: defaultContact.phoneDisplay,
      delivery: defaultDelivery,
      social: socialFromRow(null),
      company: defaultCompany,
      updatedAt: null,
      updatedBy: null,
    };
  }
  const editor = row.updatedById
    ? await prisma.staff.findUnique({
        where: { id: row.updatedById },
        select: { name: true },
      })
    : null;
  return {
    phone: row.phone,
    whatsapp: row.whatsapp,
    email: row.email,
    address: row.address,
    hours: row.hours,
    delivery: deliveryFromRow(row),
    social: socialFromRow(row),
    company: companyFromRow(row),
    updatedAt: row.updatedAt,
    updatedBy: editor?.name ?? null,
  };
}

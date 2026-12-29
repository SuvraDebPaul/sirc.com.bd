// src/lib/admin/sales/lead-actions.ts
// Quote requests logged by staff: a phone call, a WhatsApp message, a walk-in, a cold
// visit… They go through the same pipeline as website requests (quotation → order →
// delivery → invoice → payment). Staff add and edit; website requests can be corrected
// but keep their source.
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { logActivity } from "@/lib/admin/shared/activity-log";
import {
  type DocSaveState,
  parsePayload,
} from "@/lib/admin/shared/document-input";
import { leadSourceName, manualLeadSources } from "@/lib/admin/shared/labels";
import { requireStaff } from "@/lib/auth/session";
import { linkCustomer } from "@/lib/customers";
import { optionalText } from "@/lib/forms/fields";
import { normalisePhone } from "@/lib/forms/phone";
import { newReference } from "@/lib/forms/reference";
import { isUniqueClash } from "@/lib/forms/request-info";
import { TO_FIX } from "@/lib/forms/to-fix";
import { prisma } from "@/lib/prisma";

const saveSchema = z
  .object({
    id: z.string().uuid().nullable(),
    customerId: z.string().uuid().nullable(),
    source: z.enum(manualLeadSources as [string, ...string[]]).nullable(),
    sourceDetail: optionalText(160),
    assignedToId: z.string().uuid().nullable(),
    name: z.string().trim().min(2, "Enter the contact's name").max(120),
    company: optionalText(160),
    phone: z
      .string()
      .trim()
      .min(1, "Enter a mobile number")
      .transform((v, ctx) => {
        const n = normalisePhone(v);
        if (!n) {
          ctx.addIssue({
            code: "custom",
            message: "Enter a valid Bangladeshi mobile number",
          });
          return z.NEVER;
        }
        return n;
      }),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(200)
      .refine(
        (v) => !v || z.string().email().safeParse(v).success,
        "Enter a valid email address",
      )
      .transform((v) => v || undefined),
    city: optionalText(80),
    preferredContact: z.enum(["WHATSAPP", "PHONE", "EMAIL"]),
    items: z
      .array(
        z.object({
          productId: z.string().uuid().nullable(),
          name: z.string().trim().max(200),
          quantity: z.coerce.number().int().min(1, "At least 1").max(100_000),
        }),
      )
      .max(50, "Up to 50 items"),
    service: optionalText(120),
    categorySlug: optionalText(100),
    needsCalibration: z.boolean(),
    message: optionalText(4000),
    /** Where to go after saving. */
    next: z.enum(["lead", "quote"]),
  })
  .superRefine((v, ctx) => {
    if (
      !v.items.some((i) => i.name) &&
      !v.service &&
      !v.categorySlug &&
      !v.message
    )
      ctx.addIssue({
        code: "custom",
        path: ["message"],
        message: "Add a product or service, or describe what they need",
      });
  });

export async function saveLead(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const parsed = parsePayload(formData, saveSchema);
  if (!("data" in parsed)) return parsed;
  const v = parsed.data;

  const before = v.id
    ? await prisma.quoteRequest.findUnique({
        where: { id: v.id },
        select: { id: true, reference: true, source: true, customerId: true },
      })
    : null;
  if (v.id && !before) return { error: "This lead no longer exists." };
  if (!before && !v.source)
    return {
      error: TO_FIX,
      fieldErrors: { source: "Pick where this lead came from" },
    };

  if (v.assignedToId) {
    const owner = await prisma.staff.count({
      where: { id: v.assignedToId, isActive: true },
    });
    if (!owner)
      return {
        error: TO_FIX,
        fieldErrors: { assignedToId: "Pick an active staff member" },
      };
  }

  // Products: only real ones keep their link; anything else is a typed-in line
  const lines = v.items.filter((i) => i.name);
  const known = await prisma.product.findMany({
    where: {
      id: { in: lines.flatMap((i) => (i.productId ? [i.productId] : [])) },
    },
    select: { id: true },
  });
  const items = lines.map((i) => ({
    productId:
      i.productId && known.some((k) => k.id === i.productId)
        ? i.productId
        : null,
    productName: i.name,
    quantity: i.quantity,
  }));
  const kind = items.length
    ? "PRODUCT"
    : v.service
      ? "SERVICE"
      : v.categorySlug
        ? "CATEGORY"
        : "GENERAL";

  // The customer record: the one picked, else found (or started) by mobile number
  let customerId: string;
  if (v.customerId) {
    const c = await prisma.customer.count({ where: { id: v.customerId } });
    if (!c)
      return {
        error: TO_FIX,
        fieldErrors: { customer: "That customer no longer exists" },
      };
    customerId = v.customerId;
  } else {
    customerId = await linkCustomer({
      phone: v.phone,
      name: v.name,
      company: v.company,
      email: v.email,
      city: v.city,
    });
  }

  const data = {
    kind,
    customerId,
    name: v.name,
    company: v.company ?? null,
    phone: v.phone,
    email: v.email ?? null,
    city: v.city ?? null,
    preferredContact: v.preferredContact,
    service: v.service ?? null,
    categorySlug: v.categorySlug ?? null,
    needsCalibration: v.needsCalibration,
    message: v.message ?? null,
    sourceDetail: v.sourceDetail ?? null,
    assignedToId: v.assignedToId,
  } as const;

  let id: string;
  if (before) {
    await prisma.$transaction([
      prisma.quoteRequestItem.deleteMany({
        where: { quoteRequestId: before.id },
      }),
      prisma.quoteRequest.update({
        where: { id: before.id },
        data: {
          ...data,
          // A website request keeps its source
          ...(before.source !== "WEBSITE" && v.source
            ? { source: v.source as never }
            : {}),
          items: items.length ? { create: items } : undefined,
        },
      }),
    ]);
    id = before.id;
    await logActivity("LEAD", id, staff.id, "edited", "Lead details updated");
  } else {
    let created: { id: string; reference: string } | null = null;
    for (let attempt = 0; attempt < 3 && !created; attempt++) {
      try {
        created = await prisma.quoteRequest.create({
          select: { id: true, reference: true },
          data: {
            ...data,
            reference: newReference("SQ"),
            source: v.source as never,
            // Staff logging it are already talking to the customer
            status: "CONTACTED",
            createdById: staff.id,
            items: items.length ? { create: items } : undefined,
          },
        });
      } catch (e) {
        if (!isUniqueClash(e)) throw e;
      }
    }
    if (!created) return { error: "Couldn't save the lead. Try again." };
    id = created.id;
    const how = leadSourceName[v.source as keyof typeof leadSourceName];
    await logActivity(
      "LEAD",
      id,
      staff.id,
      "created",
      `Logged by hand: ${how}${v.sourceDetail ? ` (${v.sourceDetail})` : ""}`,
    );
    await logActivity(
      "CUSTOMER",
      customerId,
      staff.id,
      "lead",
      `Lead ${created.reference} (${how})`,
    );
  }
  redirect(
    v.next === "quote"
      ? `/admin/quotations/new?lead=${id}`
      : `/admin/leads/${id}?saved=1`,
  );
}

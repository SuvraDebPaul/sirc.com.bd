// src/lib/admin/customer-actions.ts
// Back-office changes to customer records: details, follow-ups, adding someone who called.
// Staff and admins alike; every change goes on the customer's timeline.
"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import {
  emailField,
  normalisePhone,
  optionalText,
  phoneField,
} from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import { type QuoteContact, toContact } from "@/lib/quotations/contacts";
import { formatDay } from "@/lib/quotations/dates";
import type { AdminActionState } from "./actions";
import { logActivity } from "./activity-log";
import { dhakaDayStart } from "./dhaka";

export type CustomerFormState = AdminActionState & {
  fieldErrors?: Record<string, string>;
  /** The contact person just saved, for the quotation editor. */
  contact?: QuoteContact;
};

const idSchema = z.string().uuid();

const details = z.object({
  type: z.enum(["BUSINESS", "INDIVIDUAL"]),
  name: z
    .string()
    .trim()
    .min(2, "Enter a name")
    .max(80, "Keep it under 80 characters"),
  designation: optionalText(80),
  company: optionalText(120),
  email: emailField,
  workPhone: z
    .string()
    .trim()
    .max(30, "Keep it under 30 characters")
    .regex(/^[\d+\-\s()/,]*$/, "Digits, spaces, + and - only")
    .transform((v) => v || undefined),
  website: z
    .string()
    .trim()
    .max(120, "Keep it under 120 characters")
    .transform((v) => v || undefined),
  taxId: optionalText(40),
  city: optionalText(60),
  address: optionalText(300),
  shippingAddress: optionalText(300),
  paymentTermDays: z
    .string()
    .trim()
    .regex(/^-?\d{0,3}$/, "Pick the payment terms")
    .transform((v) => (v ? Number(v) : 0))
    .refine((n) => n >= -2 && n <= 365, "Pick the payment terms"),
  remarks: optionalText(2000),
});

const detailKeys = [
  "type",
  "name",
  "designation",
  "company",
  "email",
  "workPhone",
  "website",
  "taxId",
  "city",
  "address",
  "shippingAddress",
  "paymentTermDays",
  "remarks",
];

/** Field names for the timeline ("Updated email, billing address"). */
const fieldNames: Record<string, string> = {
  type: "customer type",
  phone: "mobile",
  name: "name",
  designation: "designation",
  company: "company",
  email: "email",
  workPhone: "work phone",
  website: "website",
  taxId: "company ID",
  city: "city",
  address: "billing address",
  shippingAddress: "shipping address",
  paymentTermDays: "payment terms",
  remarks: "remarks",
};

const firstErrors = (error: z.ZodError) => {
  const out: Record<string, string> = {};
  for (const issue of error.issues)
    out[String(issue.path[0])] ??= issue.message;
  return out;
};

const read = (formData: FormData, keys: string[]) =>
  Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));

const toRow = (v: z.infer<typeof details>) => ({
  type: v.type,
  name: v.name,
  designation: v.designation ?? null,
  company: v.company ?? null,
  email: v.email ?? null,
  workPhone: v.workPhone ?? null,
  website: v.website ?? null,
  taxId: v.taxId ?? null,
  city: v.city ?? null,
  address: v.address ?? null,
  shippingAddress: v.shippingAddress ?? null,
  paymentTermDays: v.paymentTermDays,
  remarks: v.remarks ?? null,
});

export async function updateCustomer(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const staff = await requireStaff();
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid request." };
  const parsed = details.safeParse(read(formData, detailKeys));
  const phone = phoneField.safeParse(String(formData.get("phone") ?? ""));
  if (!parsed.success || !phone.success)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: {
        ...(parsed.success ? {} : firstErrors(parsed.error)),
        ...(phone.success
          ? {}
          : {
              phone: phone.error.issues[0]?.message ?? "Enter a mobile number",
            }),
      },
    };
  const v = parsed.data;
  if (v.type === "BUSINESS" && !v.company)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: { company: "Enter the company name" },
    };
  const before = await prisma.customer.findUnique({ where: { id: id.data } });
  if (!before) return { error: "This customer no longer exists." };

  const next = { ...toRow(v), phone: phone.data };
  const changed = (Object.keys(next) as (keyof typeof next)[]).filter(
    (k) => (before[k] ?? null) !== next[k],
  );
  if (!changed.length) return { ok: true };
  if (changed.includes("phone")) {
    const taken = await prisma.customer.findFirst({
      where: { phone: phone.data, id: { not: id.data } },
      select: { id: true },
    });
    if (taken)
      return {
        error: "Please fix the highlighted fields.",
        fieldErrors: { phone: "Another customer already has this number" },
      };
  }

  await prisma.customer.update({ where: { id: id.data }, data: next });
  await logActivity(
    "CUSTOMER",
    id.data,
    staff.id,
    "edited",
    `Updated ${changed.map((k) => fieldNames[k] ?? k).join(", ")}`,
  );
  refresh();
  return { ok: true };
}

/* ------------------------------------------------------- contact persons */

const contactSchema = z.object({
  salutation: optionalText(12),
  name: z
    .string()
    .trim()
    .min(2, "Enter their name")
    .max(80, "Keep it under 80 characters"),
  designation: optionalText(80),
  department: optionalText(80),
  phone: z
    .string()
    .trim()
    .max(30, "Keep it under 30 characters")
    .transform((v) => (v ? (normalisePhone(v) ?? v) : undefined)),
  email: emailField,
});

/** Add (no contactId) or change a contact person at a customer. */
export async function saveContact(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const staff = await requireStaff();
  const customerId = idSchema.safeParse(formData.get("customerId"));
  const contactId = String(formData.get("contactId") ?? "");
  if (
    !customerId.success ||
    (contactId && !idSchema.safeParse(contactId).success)
  )
    return { error: "Invalid request." };
  const parsed = contactSchema.safeParse(
    read(formData, [
      "salutation",
      "name",
      "designation",
      "department",
      "phone",
      "email",
    ]),
  );
  if (!parsed.success)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: firstErrors(parsed.error),
    };
  const v = parsed.data;
  const data = {
    salutation: v.salutation ?? null,
    name: v.name,
    designation: v.designation ?? null,
    department: v.department ?? null,
    phone: v.phone ?? null,
    email: v.email ?? null,
  };
  let savedId = contactId;
  if (contactId) {
    const { count } = await prisma.customerContact.updateMany({
      where: { id: contactId, customerId: customerId.data },
      data,
    });
    if (!count) return { error: "This contact no longer exists." };
  } else {
    const exists = await prisma.customer.count({
      where: { id: customerId.data },
    });
    if (!exists) return { error: "This customer no longer exists." };
    const created = await prisma.customerContact.create({
      data: { ...data, customerId: customerId.data },
      select: { id: true },
    });
    savedId = created.id;
  }
  await logActivity(
    "CUSTOMER",
    customerId.data,
    staff.id,
    "edited",
    `${contactId ? "Updated" : "Added"} contact person ${v.name}`,
  );
  refresh();
  return { ok: true, contact: toContact({ ...data, id: savedId }) };
}

/** Admins only, like every other delete. */
export async function deleteContact(
  customerId: string,
  contactId: string,
): Promise<AdminActionState> {
  const staff = await requireAdmin();
  if (
    !idSchema.safeParse(customerId).success ||
    !idSchema.safeParse(contactId).success
  )
    return { error: "Invalid request." };
  const contact = await prisma.customerContact.findFirst({
    where: { id: contactId, customerId },
    select: { name: true },
  });
  if (!contact) return { ok: true };
  await prisma.customerContact.delete({ where: { id: contactId } });
  await logActivity(
    "CUSTOMER",
    customerId,
    staff.id,
    "edited",
    `Removed contact person ${contact.name}`,
  );
  refresh();
  return { ok: true };
}

const followUp = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
    .refine((d) => !Number.isNaN(Date.parse(d)), "Pick a date"),
  note: optionalText(300),
});

export async function setFollowUp(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const staff = await requireStaff();
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid request." };
  const parsed = followUp.safeParse(read(formData, ["date", "note"]));
  if (!parsed.success)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: firstErrors(parsed.error),
    };
  const { date, note } = parsed.data;
  const { count } = await prisma.customer.updateMany({
    where: { id: id.data },
    data: { followUpAt: dhakaDayStart(date), followUpNote: note ?? null },
  });
  if (!count) return { error: "This customer no longer exists." };
  await logActivity(
    "CUSTOMER",
    id.data,
    staff.id,
    "follow-up",
    `Follow up on ${formatDay(date)}${note ? `: ${note}` : ""}`,
  );
  refresh();
  return { ok: true };
}

/** Clears the follow-up; the outcome (if given) goes on the timeline. */
export async function completeFollowUp(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const staff = await requireStaff();
  const id = idSchema.safeParse(formData.get("id"));
  const outcome = optionalText(500).safeParse(
    String(formData.get("outcome") ?? ""),
  );
  if (!id.success) return { error: "Invalid request." };
  if (!outcome.success)
    return { error: outcome.error.issues[0]?.message ?? "Too long." };

  const before = await prisma.customer.findUnique({
    where: { id: id.data },
    select: { followUpNote: true, followUpAt: true },
  });
  if (!before) return { error: "This customer no longer exists." };
  if (!before.followUpAt) return { ok: true };

  await prisma.customer.update({
    where: { id: id.data },
    data: { followUpAt: null, followUpNote: null },
  });
  await logActivity(
    "CUSTOMER",
    id.data,
    staff.id,
    "follow-up-done",
    [
      `Followed up${before.followUpNote ? ` (${before.followUpNote})` : ""}`,
      outcome.data,
    ]
      .filter(Boolean)
      .join(": "),
  );
  refresh();
  return { ok: true };
}

/** Someone who phoned or walked in: opens their record (or the existing one for that number). */
export async function createCustomer(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const staff = await requireStaff();
  const phone = phoneField.safeParse(String(formData.get("phone") ?? ""));
  const parsed = details.safeParse({
    ...read(formData, detailKeys),
    // The quick "add customer" dialog only asks for the basics
    type: formData.get("type") === "BUSINESS" ? "BUSINESS" : "INDIVIDUAL",
  });
  if (!phone.success || !parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: {
        ...(parsed.success ? {} : firstErrors(parsed.error)),
        ...(phone.success
          ? {}
          : {
              phone: phone.error.issues[0]?.message ?? "Enter a phone number",
            }),
      },
    };
  }
  const existing = await prisma.customer.findUnique({
    where: { phone: phone.data },
    select: { id: true },
  });
  if (existing) redirect(`/admin/customers/${existing.id}?existing=1`);

  const v = parsed.data;
  if (v.type === "BUSINESS" && !v.company)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: { company: "Enter the company name" },
    };
  const created = await prisma.customer.create({
    data: { ...toRow(v), phone: phone.data },
    select: { id: true },
  });
  await logActivity(
    "CUSTOMER",
    created.id,
    staff.id,
    "created",
    "Added in the back office",
  );
  redirect(`/admin/customers/${created.id}`);
}

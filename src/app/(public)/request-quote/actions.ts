// src/app/(public)/request-quote/actions.ts
"use server";

import { z } from "zod";
import { shownProduct, shownSelect } from "@/lib/catalog/naming";
import { linkCustomer } from "@/lib/customers";
import {
  emailField,
  fieldErrors,
  lineItemsField,
  nameField,
  optionalText,
  phoneField,
} from "@/lib/forms/fields";
import { newReference } from "@/lib/forms/reference";
import {
  isUniqueClash,
  RATE_MAX,
  rateWindowStart,
  requestInfo,
} from "@/lib/forms/request-info";
import { alertNewLead, emailLeadReceived, sendLater } from "@/lib/mail/alerts";
import { prisma } from "@/lib/prisma";
import type { QuoteFields, QuoteState } from "./quote-state";

const MAX_LINES = 20;

const schema = z
  .object({
    name: nameField,
    company: optionalText(120),
    phone: phoneField,
    email: emailField,
    city: optionalText(60),
    preferredContact: z.enum(["WHATSAPP", "PHONE", "EMAIL"]),
    productSlug: optionalText(200),
    quantity: z.coerce
      .number()
      .int("Whole numbers only")
      .min(1, "At least 1")
      .max(9999)
      .optional(),
    /** The quote list: JSON [{ slug, quantity }]. */
    items: lineItemsField(MAX_LINES),
    categorySlug: optionalText(100),
    service: optionalText(100),
    needsCalibration: z.boolean(),
    message: optionalText(2000),
  })
  .superRefine((v, ctx) => {
    // Without a product, category or service, the message is the only clue to what they need
    const hasTopic =
      v.productSlug || v.items.length || v.categorySlug || v.service;
    if (!hasTopic && !v.message) {
      ctx.addIssue({
        code: "custom",
        path: ["message"],
        message: "Tell us which instrument or service you need",
      });
    }
    if (v.preferredContact === "EMAIL" && !v.email) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Add your email so we can reply there",
      });
    }
  });

export async function submitQuote(
  _prev: QuoteState,
  formData: FormData,
): Promise<QuoteState> {
  const text = (key: string) => String(formData.get(key) ?? "");
  const values: QuoteFields = {
    name: text("name"),
    company: text("company"),
    phone: text("phone"),
    email: text("email"),
    city: text("city"),
    preferredContact: text("preferredContact") || "WHATSAPP",
    productSlug: text("productSlug"),
    categorySlug: text("categorySlug"),
    service: text("service"),
    quantity: text("quantity"),
    items: text("items"),
    needsCalibration: formData.get("needsCalibration") === "on" ? "on" : "",
    message: text("message"),
  };

  // Spam trap: humans never see the "website" field
  if (text("website"))
    return { status: "success", reference: newReference("SQ") };

  const parsed = schema.safeParse({
    ...values,
    quantity: values.quantity || undefined,
    needsCalibration: values.needsCalibration === "on",
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
      values,
    };
  }
  const v = parsed.data;

  const { ipHash, sourcePath } = await requestInfo();
  const recent = await prisma.quoteRequest.count({
    where: { ipHash, createdAt: { gt: rateWindowStart() } },
  });
  if (recent >= RATE_MAX) {
    return {
      status: "error",
      message:
        "You've sent several requests in a few minutes. Please message us on WhatsApp instead.",
      values,
    };
  }

  // Never trust names from the browser: look the products up ourselves
  const lines = v.productSlug
    ? [{ slug: v.productSlug, quantity: v.quantity ?? 1 }]
    : v.items;
  const found = lines.length
    ? await prisma.product.findMany({
        where: { slug: { in: lines.map((l) => l.slug) }, status: "ACTIVE" },
        select: { id: true, slug: true, ...shownSelect },
      })
    : [];
  const items = lines.flatMap((l) => {
    const p = found.find((f) => f.slug === l.slug);
    return p
      ? [
          {
            productId: p.id,
            productName: shownProduct(p),
            quantity: l.quantity,
          },
        ]
      : [];
  });

  if (lines.length && !items.length && !v.message) {
    return {
      status: "error",
      message:
        "Those products are no longer listed. Tell us what you need in the message box.",
      fieldErrors: {
        message: ["Tell us which instrument or service you need"],
      },
      values,
    };
  }

  const kind = items.length
    ? "PRODUCT"
    : v.categorySlug
      ? "CATEGORY"
      : v.service
        ? "SERVICE"
        : "GENERAL";

  const customerId = await linkCustomer({
    phone: v.phone,
    name: v.name,
    company: v.company,
    email: v.email,
    city: v.city,
  });

  // References are random; retry on the (very unlikely) clash
  for (let attempt = 0; attempt < 3; attempt++) {
    const reference = newReference("SQ");
    try {
      const lead = await prisma.quoteRequest.create({
        select: { id: true },
        data: {
          reference,
          customerId,
          kind,
          name: v.name,
          company: v.company,
          phone: v.phone,
          email: v.email,
          city: v.city,
          preferredContact: v.preferredContact,
          categorySlug: v.categorySlug,
          service: v.service,
          needsCalibration: v.needsCalibration,
          message: v.message,
          sourcePath,
          ipHash,
          items: items.length ? { create: items } : undefined,
        },
      });
      sendLater(
        () => alertNewLead(lead.id),
        () => emailLeadReceived(lead.id),
      );
      return {
        status: "success",
        reference,
        productName:
          items.length === 1
            ? items[0].productName
            : items.length > 1
              ? `${items.length} products`
              : undefined,
      };
    } catch (e) {
      if (!isUniqueClash(e)) throw e;
    }
  }
  return {
    status: "error",
    message:
      "Something went wrong saving your request. Please try again or WhatsApp us.",
    values,
  };
}

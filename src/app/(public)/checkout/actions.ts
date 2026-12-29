// src/app/(public)/checkout/actions.ts
"use server";

import { z } from "zod";
import { deliveryAreas, deliveryFeeFor, districts } from "@/config/commerce";
import { MAX_LINES } from "@/lib/cart/limits";
import { shownProduct, shownSelect } from "@/lib/catalog/naming";
import { linkCustomer } from "@/lib/customers";
import { sameLines, sentSince } from "@/lib/forms/again";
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
import {
  alertNewOrder,
  emailOrderReceived,
  sendLater,
} from "@/lib/mail/alerts";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { type OrderState, orderFields } from "./order-state";

const areaOf = (id: string) => deliveryAreas.find((a) => a.id === id);

const schema = z
  .object({
    name: nameField,
    company: optionalText(120),
    phone: phoneField,
    email: emailField,
    district: z.enum(districts, "Choose your district"),
    zone: z
      .string()
      .refine((z) => Boolean(areaOf(z)), "Choose a delivery area"),
    area: optionalText(80),
    address: z
      .string()
      .trim()
      .min(8, "Enter the full delivery address")
      .max(300, "Keep this under 300 characters"),
    notes: optionalText(500),
    items: lineItemsField(MAX_LINES).refine(
      (l) => l.length > 0,
      "Your basket is empty",
    ),
    expectedTotal: z.coerce.number().int().min(0),
  })
  .superRefine((v, ctx) => {
    const zone = areaOf(v.zone);
    if (zone?.district && zone.district !== v.district) {
      ctx.addIssue({
        code: "custom",
        path: ["zone"],
        message: `${zone.label} delivery is only for ${zone.district} district`,
      });
    }
  });

export async function placeOrder(
  _prev: OrderState,
  formData: FormData,
): Promise<OrderState> {
  const text = (key: string) => String(formData.get(key) ?? "");
  const values = orderFields(formData);

  // Spam trap
  if (text("website"))
    return { status: "error", message: "Please try again.", values };

  const parsed = schema.safeParse({
    ...values,
    items: text("items"),
    expectedTotal: text("expectedTotal"),
  });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    return {
      status: "error",
      message: errors.items?.[0] ?? "Please check the highlighted fields.",
      code: errors.items ? "basket" : undefined,
      fieldErrors: errors,
      values,
    };
  }
  const v = parsed.data;

  const { ipHash } = await requestInfo();
  const recent = await prisma.order.count({
    where: { ipHash, createdAt: { gt: rateWindowStart() } },
  });
  if (recent >= RATE_MAX) {
    return {
      status: "error",
      message:
        "You've placed several orders in a few minutes. Please call or WhatsApp us to continue.",
      values,
    };
  }

  // Prices come from the catalogue, never from the browser
  const products = await prisma.product.findMany({
    where: {
      slug: { in: v.items.map((l) => l.slug) },
      status: "ACTIVE",
      priceMode: "FIXED",
      price: { gt: 0 },
      stockStatus: { not: "OUT_OF_STOCK" },
    },
    select: { id: true, slug: true, ...shownSelect, sku: true, price: true },
  });
  const lines = v.items.flatMap((l) => {
    const p = products.find((x) => x.slug === l.slug);
    if (!p?.price) return [];
    return [
      {
        productId: p.id,
        productName: shownProduct(p),
        sku: p.sku,
        unitPrice: p.price,
        quantity: l.quantity,
        lineTotal: p.price * l.quantity,
      },
    ];
  });
  if (lines.length !== v.items.length) {
    return {
      status: "error",
      code: "basket",
      message:
        "Some products in your basket can no longer be ordered online. We've updated your basket; please review it.",
      values,
    };
  }

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  // Fees as currently set on /admin/settings
  const { delivery } = await getSiteSettings();
  const deliveryFee = deliveryFeeFor(delivery, v.zone, subtotal) ?? 0;
  const total = subtotal + deliveryFee;
  if (total !== v.expectedTotal) {
    return {
      status: "error",
      code: "basket",
      message:
        "Prices have changed since you opened this page. Please check the updated total and place your order again.",
      values,
    };
  }

  // Sent again without an answer to the first: that one may be here already
  const since = sentSince(formData);
  if (since) {
    const here = await prisma.order.findMany({
      where: {
        createdAt: { gt: since },
        phone: v.phone,
        name: v.name,
        address: v.address,
        total,
      },
      select: {
        number: true,
        items: { select: { productId: true, quantity: true } },
      },
    });
    const first = here.find((o) => sameLines(o.items, lines));
    if (first) return { status: "success", number: first.number, total };
  }

  const customerId = await linkCustomer({
    phone: v.phone,
    name: v.name,
    company: v.company,
    email: v.email,
    city: v.district,
    address: [v.address, v.area, v.district].filter(Boolean).join(", "),
  });

  for (let attempt = 0; attempt < 3; attempt++) {
    const number = newReference("SO");
    try {
      const order = await prisma.order.create({
        select: { id: true },
        data: {
          number,
          customerId,
          name: v.name,
          company: v.company,
          phone: v.phone,
          email: v.email,
          district: v.district,
          deliveryZone: v.zone,
          area: v.area,
          address: v.address,
          notes: v.notes,
          subtotal,
          deliveryFee,
          total,
          ipHash,
          items: { create: lines },
        },
      });
      sendLater(
        () => alertNewOrder(order.id),
        () => emailOrderReceived(order.id),
      );
      return { status: "success", number, total };
    } catch (e) {
      if (!isUniqueClash(e)) throw e;
    }
  }
  return {
    status: "error",
    message:
      "Something went wrong placing your order. Please try again or call us.",
    values,
  };
}

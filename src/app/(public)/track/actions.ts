// src/app/(public)/track/actions.ts
"use server";

import { shownItem, shownItemSelect } from "@/lib/catalog/naming";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";

export type TrackedOrder = {
  number: string;
  status: "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  placedAt: string;
  updatedAt: string;
  district: string;
  total: number;
  deliveryFee: number;
  items: { name: string; quantity: number; lineTotal: number }[];
};

export type TrackState =
  | { status: "idle" }
  | { status: "error"; message: string; number: string; phone: string }
  | { status: "found"; order: TrackedOrder };

export async function trackOrder(
  _prev: TrackState,
  formData: FormData,
): Promise<TrackState> {
  const rawNumber = String(formData.get("number") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const number = rawNumber.toUpperCase().replace(/\s+/g, "");
  const phone = normalisePhone(rawPhone);

  if (!/^SO-\d{6}-[2-9A-HJ-NP-Z]{4}$/.test(number) || !phone) {
    return {
      status: "error",
      message:
        "Enter the order number from your confirmation (like SO-261206-7KQ4) and the mobile number you ordered with.",
      number: rawNumber,
      phone: rawPhone,
    };
  }

  // Both must match, so order numbers alone reveal nothing
  const order = await prisma.order.findFirst({
    where: { number, phone },
    select: {
      number: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      district: true,
      total: true,
      deliveryFee: true,
      items: {
        select: {
          productName: true,
          ...shownItemSelect,
          quantity: true,
          lineTotal: true,
        },
      },
    },
  });
  if (!order) {
    return {
      status: "error",
      message:
        "We couldn't find an order with that number and mobile number. Check both, or contact us.",
      number: rawNumber,
      phone: rawPhone,
    };
  }

  return {
    status: "found",
    order: {
      number: order.number,
      status: order.status,
      placedAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      district: order.district,
      total: order.total,
      deliveryFee: order.deliveryFee,
      items: order.items.map((i) => ({
        name: shownItem(i),
        quantity: i.quantity,
        lineTotal: i.lineTotal,
      })),
    },
  };
}

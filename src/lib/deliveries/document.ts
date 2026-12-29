// src/lib/deliveries/document.ts
// Everything a delivery challan shows, for the on-screen page and the PDF.
import {
  type DocHouse,
  docFileName,
  documentHouse,
} from "@/lib/documents/house";
import { formatPhone } from "@/lib/forms/phone";
import "server-only";
import type { DeliveryStatus } from "@db/enums";
import { shownLine } from "@/lib/catalog/naming";
import { dayOf } from "@/lib/dates";
import { type PoRef, poSelect, toPo } from "@/lib/documents/customer-po";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { splitLines } from "@/lib/documents/text";
import { prisma } from "@/lib/prisma";
import { getSalesSettings } from "@/lib/settings";
import { serialList } from "./form";

export type DeliveryDoc = DocHouse & {
  id: string;
  number: string;
  status: DeliveryStatus;
  date: string;
  /** Null for repaired equipment going back without a sales order. */
  orderId: string | null;
  orderNumber: string | null;
  quotation: { id: string; number: string } | null;
  /** The customer's purchase order this delivery is against. */
  po: PoRef | null;
  customerId: string | null;
  shipTo: {
    name: string;
    company: string | null;
    phone: string;
    address: string;
  };
  method: string | null;
  trackingRef: string | null;
  notes: string | null;
  /** Extra accessories supplied with this delivery. */
  accessories: string[];
  dispatchedAt: Date | null;
  deliveredAt: Date | null;
  receivedBy: string | null;
  items: {
    id: string;
    name: string;
    model: string | null;
    brand: string | null;
    unit: string | null;
    quantity: number;
    includes: string[];
    serials: string[];
    /** The repair jobs this is the equipment of. */
    repairs: { id: string; number: string }[];
  }[];
  units: number;
  preparedBy: DocSigner | null;
  createdAt: Date;
  deliveryNote: string;
};

export async function loadDeliveryDoc(id: string): Promise<DeliveryDoc | null> {
  const [d, house, sales] = await Promise.all([
    prisma.delivery.findUnique({
      where: { id },
      include: {
        items: {
          orderBy: { position: "asc" },
          include: {
            repairJobs: {
              orderBy: { number: "asc" },
              select: { id: true, number: true },
            },
          },
        },
        order: {
          select: {
            number: true,
            quotation: {
              select: { id: true, number: true, customerPo: poSelect },
            },
          },
        },
        createdBy: signerSelect,
      },
    }),
    documentHouse(),
    getSalesSettings(),
  ]);
  if (!d) return null;
  return {
    id: d.id,
    number: d.number,
    status: d.status,
    date: dayOf(d.date),
    orderId: d.orderId,
    orderNumber: d.order?.number ?? null,
    quotation: d.order?.quotation ?? null,
    po: toPo(d.order?.quotation?.customerPo),
    customerId: d.customerId,
    shipTo: {
      name: d.name,
      company: d.company,
      phone: formatPhone(d.phone),
      address: d.address,
    },
    method: d.method,
    trackingRef: d.trackingRef,
    notes: d.notes,
    accessories: splitLines(d.accessories),
    dispatchedAt: d.dispatchedAt,
    deliveredAt: d.deliveredAt,
    receivedBy: d.receivedBy,
    items: d.items.map(shownLine).map((i) => ({
      id: i.id,
      name: i.name,
      model: i.model,
      brand: i.brand,
      unit: i.unit,
      quantity: i.quantity,
      includes: splitLines(i.inTheBox),
      serials: serialList(i.serials ?? ""),
      repairs: i.repairJobs,
    })),
    units: d.items.reduce((n, i) => n + i.quantity, 0),
    preparedBy: toSigner(d.createdBy),
    createdAt: d.createdAt,
    deliveryNote: sales.deliveryNote,
    ...house,
  };
}

/** "SIRC-Challan-DC-00001.pdf" */
export const deliveryFileName = (number: string, pad = false) =>
  docFileName("Challan", number, pad);

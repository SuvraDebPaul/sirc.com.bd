// src/lib/deliveries/document.ts
// Everything a delivery challan shows, for the on-screen page and the PDF.
import "server-only";
import { siteConfig } from "@/config/site";
import { formatPhone } from "@/lib/admin/format";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { prisma } from "@/lib/prisma";
import { dayOf } from "@/lib/quotations/dates";
import type { QuotationDoc } from "@/lib/quotations/document";
import { getSalesSettings, getSiteSettings } from "@/lib/settings";
import type { DeliveryStatus } from "../../../generated/prisma/enums";
import { serialList } from "./form";

export type DeliveryDoc = {
  id: string;
  number: string;
  status: DeliveryStatus;
  date: string;
  orderId: string;
  orderNumber: string;
  quotation: { id: string; number: string } | null;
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
    serials: string[];
  }[];
  units: number;
  preparedBy: DocSigner | null;
  createdAt: Date;
  deliveryNote: string;
  pad: QuotationDoc["pad"];
  seller: QuotationDoc["seller"];
};

export async function loadDeliveryDoc(id: string): Promise<DeliveryDoc | null> {
  const [d, settings, sales, pad] = await Promise.all([
    prisma.delivery.findUnique({
      where: { id },
      include: {
        items: { orderBy: { position: "asc" } },
        order: {
          select: {
            number: true,
            quotation: { select: { id: true, number: true } },
          },
        },
        createdBy: signerSelect,
      },
    }),
    getSiteSettings(),
    getSalesSettings(),
    prisma.siteSettings.findUnique({
      where: { id: 1 },
      select: { padTopMm: true, padBottomMm: true },
    }),
  ]);
  if (!d) return null;
  const { contact, company } = settings;
  return {
    id: d.id,
    number: d.number,
    status: d.status,
    date: dayOf(d.date),
    orderId: d.orderId,
    orderNumber: d.order.number,
    quotation: d.order.quotation,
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
    dispatchedAt: d.dispatchedAt,
    deliveredAt: d.deliveredAt,
    receivedBy: d.receivedBy,
    items: d.items.map((i) => ({
      id: i.id,
      name: i.name,
      model: i.model,
      brand: i.brand,
      unit: i.unit,
      quantity: i.quantity,
      serials: serialList(i.serials ?? ""),
    })),
    units: d.items.reduce((n, i) => n + i.quantity, 0),
    preparedBy: toSigner(d.createdBy),
    createdAt: d.createdAt,
    deliveryNote: sales.deliveryNote,
    pad: { topMm: pad?.padTopMm ?? 45, bottomMm: pad?.padBottomMm ?? 25 },
    seller: {
      name: company.legalName || siteConfig.name,
      address: contact.address,
      phone: contact.phoneDisplay,
      email: contact.email,
      website: new URL(siteConfig.url).host,
      tradeLicence: company.tradeLicence,
      whatsapp: contact.whatsapp,
    },
  };
}

/** "SIRC-Challan-DC-00001.pdf" */
export const deliveryFileName = (number: string, pad = false) =>
  `SIRC-Challan-${number}${pad ? "-pad" : ""}.pdf`;

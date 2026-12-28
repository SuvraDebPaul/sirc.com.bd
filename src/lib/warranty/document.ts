// src/lib/warranty/document.ts
// Everything a warranty certificate shows, for the on-screen page and the PDF.
import "server-only";
import { shownGear } from "@/lib/catalog/naming";
import { poSelect } from "@/lib/customer-po/po";
import { serialList } from "@/lib/deliveries/form";
import { type DocHouse, documentHouse } from "@/lib/documents/house";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { prisma } from "@/lib/prisma";
import { dayOf } from "@/lib/quotations/dates";
import type { Prisma } from "../../../generated/prisma/client";
import type { WarrantyKind } from "../../../generated/prisma/enums";

export type WarrantyDoc = DocHouse & {
  id: string;
  number: string;
  kind: WarrantyKind;
  to: { name: string; company: string | null; address: string | null };
  product: { name: string; brand: string | null; model: string | null };
  serials: string[];
  issueDate: string;
  startDate: string;
  endDate: string;
  months: number;
  challanNumber: string | null;
  orderNumber: string | null;
  poNumber: string | null;
  serviceDate: string | null;
  jobRef: string | null;
  workDone: string | null;
  partsReplaced: string | null;
  terms: string;
  voided: boolean;
  signer: DocSigner | null;
};

/** In the order they were made. */
export async function loadWarrantyDocs(
  where: Prisma.WarrantyCertificateWhereInput,
): Promise<WarrantyDoc[]> {
  const [rows, house] = await Promise.all([
    prisma.warrantyCertificate.findMany({
      where,
      orderBy: [{ createdAt: "asc" }, { number: "asc" }],
      take: 200,
      include: {
        delivery: {
          select: {
            number: true,
            order: {
              select: {
                number: true,
                quotation: { select: { customerPo: poSelect } },
              },
            },
          },
        },
        signedBy: signerSelect,
      },
    }),
    documentHouse(),
  ]);
  return rows.map(shownGear).map((w) => ({
    id: w.id,
    number: w.number,
    kind: w.kind,
    to: { name: w.name, company: w.company, address: w.address },
    product: { name: w.productName, brand: w.brand, model: w.model },
    serials: serialList(w.serials),
    issueDate: dayOf(w.issueDate),
    startDate: dayOf(w.startDate),
    endDate: dayOf(w.endDate),
    months: w.months,
    challanNumber: w.delivery?.number ?? null,
    orderNumber: w.delivery?.order?.number ?? null,
    poNumber: w.delivery?.order?.quotation?.customerPo?.number ?? null,
    serviceDate: w.serviceDate ? dayOf(w.serviceDate) : null,
    jobRef: w.jobRef,
    workDone: w.workDone,
    partsReplaced: w.partsReplaced,
    terms: w.terms,
    voided: Boolean(w.voidedAt),
    signer: toSigner(w.signedBy),
    ...house,
  }));
}

/** What a certificate's rows say about the product, on screen and in the PDF. */
export const warrantyRows = (w: WarrantyDoc): [string, string][] =>
  (
    [
      [w.kind === "REPAIR" ? "Equipment" : "Product", w.product.name],
      ["Brand", w.product.brand],
      ["Model No", w.product.model],
      [
        w.serials.length > 1 ? `Serial Nos (${w.serials.length})` : "Serial No",
        w.serials.join(", "),
      ],
      ["Work Done", w.workDone],
      ["Parts Replaced", w.partsReplaced],
    ] as [string, string | null][]
  ).filter((r): r is [string, string] => Boolean(r[1]));

/** The sentence at the top of a certificate. */
export const warrantyLead = (w: WarrantyDoc) =>
  w.kind === "REPAIR"
    ? `This is to certify that the equipment below was repaired by ${w.seller.name} and that this repair is under warranty for the period stated, on the terms below.`
    : `This is to certify that the product below was supplied by ${w.seller.name} and is under warranty for the period stated, on the terms below.`;

/** "SIRC-Warranty-WC-0000001.pdf" */
export const warrantyFileName = (number: string, pad = false) =>
  `SIRC-Warranty-${number}${pad ? "-without-pad" : ""}.pdf`;

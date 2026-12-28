// src/lib/repairs/document.ts
// The two papers of a repair, for the on-screen page and the PDF: the receipt the customer
// gets when leaving equipment (everything from that visit), and the service report that goes
// back with each piece.
import "server-only";
import { shownLine } from "@/lib/catalog/naming";
import { type DocHouse, documentHouse } from "@/lib/documents/house";
import { type DocSigner, signerSelect, toSigner } from "@/lib/documents/signer";
import { prisma } from "@/lib/prisma";
import { dayOf } from "@/lib/quotations/dates";
import { splitLines } from "@/lib/quotations/text";
import {
  DECLINED_REASON,
  repairStage,
  STOPPED_REASON,
} from "@/lib/repairs/repairs";
import { getSalesSettings } from "@/lib/settings";
import type { RepairOutcome } from "../../../generated/prisma/enums";

export type RepairDocItem = {
  id: string;
  number: string;
  product: { name: string; brand: string | null; model: string | null };
  serial: string | null;
  problem: string;
  accessories: string[];
  condition: string | null;
  promisedOn: string | null;
};

export type RepairDoc = DocHouse & {
  to: { name: string; company: string | null; address: string | null };
  receivedOn: string;
  broughtBy: string | null;
  /** The job itself. */
  job: RepairDocItem & {
    findings: string | null;
    workDone: string | null;
    partsReplaced: string | null;
    outcome: RepairOutcome | null;
    finishedOn: string | null;
    returnedOn: string | null;
    returnedTo: string | null;
    quotationNumber: string | null;
    certificateNumber: string | null;
    /** Who repaired it, else who took it in. */
    signer: DocSigner | null;
  };
  /** Everything handed over in that visit, this job included. */
  visit: RepairDocItem[];
  receivedBy: DocSigner | null;
  receiptNote: string;
};

export async function loadRepairDoc(id: string): Promise<RepairDoc | null> {
  const [r, house, sales] = await Promise.all([
    prisma.repairJob.findUnique({
      where: { id },
      include: {
        engineer: signerSelect,
        createdBy: signerSelect,
        quotation: { select: { number: true, status: true } },
        certificates: {
          where: { voidedAt: null },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { number: true },
        },
      },
    }),
    documentHouse(),
    getSalesSettings(),
  ]);
  if (!r) return null;
  // Going back on a declined price: the report is printed before it's marked returned
  const declined = repairStage(r) === "DECLINED";
  const outcome = declined ? "NOT_REPAIRED" : r.outcome;
  const visit = await prisma.repairJob.findMany({
    where: { visitId: r.visitId },
    orderBy: { number: "asc" },
  });
  const item = (j: (typeof visit)[number]): RepairDocItem => ({
    id: j.id,
    number: j.number,
    product: shownLine({
      name: j.productName,
      brand: j.brand,
      model: j.model,
    }),
    serial: j.serial,
    problem: j.problem,
    accessories: splitLines(j.accessories),
    condition: j.condition,
    promisedOn: j.promisedOn ? dayOf(j.promisedOn) : null,
  });
  return {
    ...house,
    to: { name: r.name, company: r.company, address: r.address },
    receivedOn: dayOf(r.receivedOn),
    broughtBy: r.broughtBy,
    job: {
      ...item(r),
      findings: r.findings,
      // Taken back before anyone looked at it
      workDone: declined
        ? DECLINED_REASON
        : outcome === "NOT_REPAIRED" && !r.workDone && !r.findings
          ? STOPPED_REASON
          : r.workDone,
      partsReplaced: r.partsReplaced,
      outcome,
      finishedOn: r.finishedOn ? dayOf(r.finishedOn) : null,
      returnedOn: r.returnedOn ? dayOf(r.returnedOn) : null,
      returnedTo: r.returnedTo,
      quotationNumber: r.quotation?.number ?? null,
      certificateNumber: r.certificates[0]?.number ?? null,
      signer: toSigner(r.engineer ?? r.createdBy),
    },
    visit: visit.map(item),
    receivedBy: toSigner(r.createdBy),
    receiptNote: sales.repairReceiptNote,
  };
}

/** The rows of a service report, on screen and in the PDF. */
export const reportRows = ({ job }: RepairDoc): [string, string][] =>
  (
    [
      ["Equipment", job.product.name],
      ["Brand", job.product.brand],
      ["Model No", job.product.model],
      ["Serial No", job.serial],
      ["Problem Reported", job.problem],
      ["What We Found", job.findings],
      [
        job.outcome === "NOT_REPAIRED" ? "Not Repaired" : "Work Done",
        job.outcome && job.workDone,
      ],
      ["Parts Replaced", job.outcome && job.partsReplaced],
      ["Received With It", job.accessories.join(", ")],
      [
        "Result",
        job.outcome === "REPAIRED"
          ? "Repaired"
          : job.outcome === "NOT_REPAIRED"
            ? "Returned without repair"
            : null,
      ],
    ] as [string, string | null][]
  ).filter((row): row is [string, string] => Boolean(row[1]));

/** "SIRC-Repair-Receipt-RJ-0000001.pdf" */
export const repairFileName = (
  number: string,
  paper: "receipt" | "report",
  pad = false,
) =>
  `SIRC-${paper === "receipt" ? "Repair-Receipt" : "Service-Report"}-${number}${pad ? "-without-pad" : ""}.pdf`;

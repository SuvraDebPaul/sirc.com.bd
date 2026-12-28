// src/lib/admin/warranties.ts
// Reads for the warranty certificate pages, and what a cancelled challan does to its
// certificates. Every read checks the session itself.
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { shownGear, shownLine } from "@/lib/catalog/naming";
import { serialList } from "@/lib/deliveries/form";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import { addDays, dayOf, dhakaToday } from "@/lib/quotations/dates";
import { getSalesSettings } from "@/lib/settings";
import { serialKey } from "@/lib/stock/stock";
import {
  ENDING_DAYS,
  monthsFromText,
  type WarrantyFormValues,
  type WarrantyLine,
} from "@/lib/warranty/warranty";
import type { Prisma } from "../../../generated/prisma/client";
import type { WarrantyKind } from "../../../generated/prisma/enums";
import { formatPhone } from "./format";
import { peekDocumentCounter } from "./numbering";
import { PAGE_SIZE } from "./queries";
import { repairToCertify } from "./repairs";
import type { Db } from "./stock-levels";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day = (d: string) => new Date(`${d}T00:00:00Z`);

export const warrantyShows = [
  "PRODUCT",
  "REPAIR",
  "ENDING",
  "ENDED",
  "VOID",
] as const;
export type WarrantyShow = (typeof warrantyShows)[number];

/** Challans older than this aren't brought up for a certificate. */
export const RECENT_DAYS = 30;

const live = { voidedAt: null } satisfies Prisma.WarrantyCertificateWhereInput;

const showing = (
  show: WarrantyShow,
  today: string,
): Prisma.WarrantyCertificateWhereInput =>
  ({
    PRODUCT: { ...live, kind: "PRODUCT" as const },
    REPAIR: { ...live, kind: "REPAIR" as const },
    ENDING: {
      ...live,
      endDate: { gte: day(today), lte: day(addDays(today, ENDING_DAYS)) },
    },
    ENDED: { ...live, endDate: { lt: day(today) } },
    VOID: { voidedAt: { not: null } },
  })[show];

/* ---------------------------------------------- challans and certificates */

const issueSelect = {
  id: true,
  number: true,
  status: true,
  date: true,
  deliveredAt: true,
  customerId: true,
  name: true,
  company: true,
  phone: true,
  address: true,
  order: { select: { quotation: { select: { warranty: true } } } },
  items: {
    orderBy: { position: "asc" },
    select: {
      id: true,
      productId: true,
      name: true,
      brand: true,
      model: true,
      quantity: true,
      serials: true,
      product: { select: { warrantyMonths: true } },
      repairJobs: { take: 1, select: { id: true } },
    },
  },
  warranties: {
    orderBy: [{ createdAt: "asc" }, { number: "asc" }],
    select: {
      id: true,
      number: true,
      productId: true,
      productName: true,
      brand: true,
      model: true,
      serials: true,
      endDate: true,
      voidedAt: true,
    },
  },
} satisfies Prisma.DeliverySelect;

type IssueRow = Prisma.DeliveryGetPayload<{ select: typeof issueSelect }>;

/** The same serial number can be on two different products. */
const unitKey = (productId: string | null, serial: string) =>
  `${productId ?? ""} ${serialKey(serial)}`;

/** Each line's serial numbers that no valid certificate of this challan has. */
export function uncovered(d: Pick<IssueRow, "items" | "warranties">) {
  const covered = new Set(
    d.warranties
      .filter((w) => !w.voidedAt)
      .flatMap((w) =>
        serialList(w.serials).map((s) => unitKey(w.productId, s)),
      ),
  );
  // Repaired equipment gets its certificate from the repair job
  const sold = d.items.filter((i) => !i.repairJobs.length);
  return sold.map((item) => {
    const all = serialList(item.serials ?? "");
    return {
      item,
      all,
      serials: all.filter((s) => !covered.has(unitKey(item.productId, s))),
    };
  });
}

/** For the save action, inside its transaction. */
export const deliveryToIssue = (db: Db, id: string) =>
  db.delivery.findUnique({ where: { id }, select: issueSelect });

/** The certificates panel of a challan. */
export async function deliveryWarranties(deliveryId: string) {
  await requireStaff();
  if (!UUID.test(deliveryId)) return null;
  const [d, sales] = await Promise.all([
    deliveryToIssue(prisma, deliveryId),
    getSalesSettings(),
  ]);
  if (!d) return null;
  // Nothing sold on it, only repaired equipment and perhaps a charge
  if (
    !d.warranties.length &&
    d.items.some((i) => i.repairJobs.length) &&
    uncovered(d).every((l) => !l.all.length)
  )
    return null;
  const quoted = d.order?.quotation?.warranty ?? null;
  const agreed = monthsFromText(quoted);
  const onChallan = new Set(
    d.items.flatMap((i) =>
      serialList(i.serials ?? "").map((s) => unitKey(i.productId, s)),
    ),
  );
  return {
    /** A cancelled challan gets none. */
    open: d.status !== "CANCELLED",
    startDate: d.deliveredAt ? dhakaToday(d.deliveredAt) : dayOf(d.date),
    certificates: d.warranties.map((w) => ({
      id: w.id,
      number: w.number,
      productName: shownGear(w).productName,
      serials: serialList(w.serials),
      endDate: dayOf(w.endDate),
      voided: Boolean(w.voidedAt),
      /** Serial numbers on it that the challan no longer has. */
      gone: w.voidedAt
        ? []
        : serialList(w.serials).filter(
            (s) => !onChallan.has(unitKey(w.productId, s)),
          ),
    })),
    lines: uncovered(d).map(({ item, all, serials }): WarrantyLine => {
      const own = item.product?.warrantyMonths;
      return {
        itemId: item.id,
        name: shownLine(item).name,
        quantity: item.quantity,
        serials,
        covered: all.length - serials.length,
        ...(agreed !== null
          ? { months: agreed, source: `Quotation: ${quoted}` }
          : own
            ? { months: own, source: "From the product" }
            : { months: sales.warrantyMonths, source: "Your usual period" }),
      };
    }),
  };
}

export type DeliveryWarranties = NonNullable<
  Awaited<ReturnType<typeof deliveryWarranties>>
>;

/** Recent challans with serial numbers that have no certificate, newest first. */
async function challansToDo() {
  const since = addDays(dhakaToday(), -RECENT_DAYS);
  const rows = await prisma.delivery.findMany({
    where: {
      status: { not: "CANCELLED" },
      date: { gte: day(since) },
      items: { some: { serials: { not: null } } },
    },
    orderBy: [{ date: "desc" }, { number: "desc" }],
    take: 200,
    select: issueSelect,
  });
  return rows.flatMap((d) => {
    const lines = uncovered(d).filter((l) => l.serials.length);
    return lines.length
      ? [
          {
            id: d.id,
            number: d.number,
            status: d.status,
            date: dayOf(d.date),
            name: d.name,
            company: d.company,
            phone: d.phone,
            products: lines.map((l) => shownLine(l.item).name),
            serials: lines.reduce((n, l) => n + l.serials.length, 0),
          },
        ]
      : [];
  });
}

/** Certificates of a challan that was cancelled or is being deleted. Returns how many. */
export async function voidDeliveryWarranties(
  db: Db,
  delivery: { id: string; number: string },
  staffId: string,
  why: "cancelled" | "deleted",
) {
  const rows = await db.warrantyCertificate.findMany({
    where: { deliveryId: delivery.id, ...live },
    select: { id: true },
  });
  if (!rows.length) return 0;
  const ids = rows.map((r) => r.id);
  await db.warrantyCertificate.updateMany({
    where: { id: { in: ids } },
    data: { voidedAt: new Date() },
  });
  await db.activity.createMany({
    data: ids.map((subjectId) => ({
      subjectType: "WARRANTY" as const,
      subjectId,
      staffId,
      action: "status",
      detail: `Void: delivery challan ${delivery.number} was ${why}`,
    })),
  });
  return rows.length;
}

/* ----------------------------------------------------------------- list */

export async function getWarrantyFigures() {
  const staff = await requireStaff();
  await io();
  const today = dhakaToday();
  const running = { ...live, endDate: { gte: day(today) } };
  const [kinds, ending, month, toDo] = await Promise.all([
    prisma.warrantyCertificate.groupBy({
      by: ["kind"],
      where: running,
      _count: true,
    }),
    prisma.warrantyCertificate.count({ where: showing("ENDING", today) }),
    prisma.warrantyCertificate.count({
      where: { ...live, issueDate: { gte: day(`${today.slice(0, 7)}-01`) } },
    }),
    challansToDo(),
  ]);
  const of = (kind: WarrantyKind) =>
    kinds.find((k) => k.kind === kind)?._count ?? 0;
  return {
    staff,
    product: of("PRODUCT"),
    repair: of("REPAIR"),
    ending,
    month,
    toDo,
  };
}

export async function listWarranties(params: {
  status?: string;
  q?: string;
  page?: string;
}) {
  await requireStaff();
  await io();
  const today = dhakaToday();
  const show = warrantyShows.find((s) => s === params.status);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const term = params.q?.trim().slice(0, 100);
  const phone = term ? normalisePhone(term) : null;
  const like = { contains: term, mode: "insensitive" as const };
  const search: Prisma.WarrantyCertificateWhereInput = term
    ? {
        OR: [
          { number: like },
          { serials: like },
          { productName: like },
          { model: like },
          { name: like },
          { company: like },
          { jobRef: like },
          { delivery: { number: like } },
          ...(phone ? [{ phone }] : []),
        ],
      }
    : {};
  const where = { AND: [search, show ? showing(show, today) : {}] };
  const [rows, total, all, ...counts] = await Promise.all([
    prisma.warrantyCertificate.findMany({
      where,
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        kind: true,
        name: true,
        company: true,
        phone: true,
        productName: true,
        brand: true,
        model: true,
        serials: true,
        issueDate: true,
        endDate: true,
        months: true,
        voidedAt: true,
        delivery: { select: { number: true } },
      },
    }),
    prisma.warrantyCertificate.count({ where }),
    prisma.warrantyCertificate.count(),
    ...warrantyShows.map((s) =>
      prisma.warrantyCertificate.count({ where: showing(s, today) }),
    ),
  ]);
  return {
    rows: rows.map(shownGear).map((r) => ({
      ...r,
      serials: serialList(r.serials),
      issueDate: dayOf(r.issueDate),
      endDate: dayOf(r.endDate),
      voided: Boolean(r.voidedAt),
    })),
    total,
    all,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    show,
    counts: Object.fromEntries(
      warrantyShows.map((s, i) => [s, counts[i]]),
    ) as Record<WarrantyShow, number>,
  };
}

/* ------------------------------------------------------- one certificate */

/** What its page needs besides the document itself (loadWarrantyDocs). */
export async function getWarranty(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  return prisma.warrantyCertificate.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      phone: true,
      voidedAt: true,
      createdAt: true,
      customerId: true,
      productId: true,
      delivery: { select: { id: true, number: true } },
      repairJob: { select: { id: true, number: true } },
      createdBy: { select: { name: true } },
    },
  });
}

/** An edit, or a new repair certificate (for ?repair= or ?customer=). */
export async function warrantyValues(from: {
  id?: string;
  customer?: string;
  repair?: string;
}): Promise<WarrantyFormValues | null> {
  const staff = await requireStaff();
  if (from.id) {
    if (!UUID.test(from.id)) return null;
    const w = await prisma.warrantyCertificate.findUnique({
      where: { id: from.id },
      include: {
        delivery: {
          select: {
            id: true,
            number: true,
            items: { select: { productId: true, serials: true } },
          },
        },
      },
    });
    if (!w || w.voidedAt) return null;
    return {
      id: w.id,
      number: w.number,
      repairJobId: w.repairJobId,
      kind: w.kind,
      customerId: w.customerId,
      name: w.name,
      company: w.company ?? "",
      phone: formatPhone(w.phone),
      address: w.address ?? "",
      productName: w.productName,
      brand: w.brand ?? "",
      model: w.model ?? "",
      serials: w.serials,
      issueDate: dayOf(w.issueDate),
      startDate: dayOf(w.startDate),
      months: w.months,
      serviceDate: w.serviceDate ? dayOf(w.serviceDate) : "",
      jobRef: w.jobRef ?? "",
      workDone: w.workDone ?? "",
      partsReplaced: w.partsReplaced ?? "",
      terms: w.terms,
      signedById: w.signedById ?? "",
      challan: w.delivery && {
        id: w.delivery.id,
        number: w.delivery.number,
        serials: w.delivery.items
          .filter((i) => i.productId === w.productId)
          .flatMap((i) => serialList(i.serials ?? "")),
      },
    };
  }

  const [counter, sales, customer, job] = await Promise.all([
    peekDocumentCounter("repairWarranty"),
    getSalesSettings(),
    from.customer && UUID.test(from.customer)
      ? prisma.customer.findUnique({ where: { id: from.customer } })
      : null,
    from.repair ? repairToCertify(from.repair) : null,
  ]);
  if (from.repair && !job) return null;
  const today = dhakaToday();
  const values: WarrantyFormValues = {
    id: null,
    number: counter.preview,
    repairJobId: null,
    kind: "REPAIR",
    customerId: customer?.id ?? null,
    name: customer?.name ?? "",
    company: customer?.company ?? "",
    phone: customer ? formatPhone(customer.phone) : "",
    address: customer?.address ?? customer?.city ?? "",
    productName: "",
    brand: "",
    model: "",
    serials: "",
    issueDate: today,
    startDate: today,
    months: sales.repairWarrantyMonths,
    serviceDate: today,
    jobRef: "",
    workDone: "",
    partsReplaced: "",
    terms: sales.repairWarrantyTerms,
    signedById: staff.id,
    challan: null,
  };
  if (!job) return values;
  return {
    ...values,
    repairJobId: job.id,
    customerId: job.customerId,
    name: job.name,
    company: job.company ?? "",
    phone: formatPhone(job.phone),
    address: job.address ?? "",
    productName: job.productName,
    brand: job.brand ?? "",
    model: job.model ?? "",
    serials: job.serial ?? "",
    // It starts when they get it back
    startDate: job.returnedOn ? dayOf(job.returnedOn) : today,
    serviceDate: job.finishedOn ? dayOf(job.finishedOn) : today,
    jobRef: job.number,
    workDone: job.workDone ?? "",
    partsReplaced: job.partsReplaced ?? "",
  };
}

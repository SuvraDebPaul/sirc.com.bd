// src/lib/admin/repairs.ts
// Reads for the repair job pages. Every function checks the session itself.
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { shownGear } from "@/lib/catalog/naming";
import { normalisePhone } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import { addDays, dayOf, dhakaToday, formatDay } from "@/lib/quotations/dates";
import {
  challanFrom,
  DECLINED_REASON,
  emptyRepairItem,
  goesBack,
  type RepairFormValues,
  repairStage,
} from "@/lib/repairs/repairs";
import type { Prisma } from "../../../generated/prisma/client";
import { logActivity } from "./activity-log";
import { formatPhone } from "./format";
import type { OrderLine } from "./fulfilment";
import { peekDocumentCounter } from "./numbering";
import { PAGE_SIZE } from "./queries";
import type { Db } from "./stock-levels";
import { refuse } from "./turns";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day = (d: string) => new Date(`${d}T00:00:00Z`);

/** The list's tabs, in the order the work goes. */
export const repairTabs = [
  "CHECK",
  "QUOTE",
  "ANSWER",
  "REPAIR",
  "RETURN",
  "RETURNED",
] as const;
export type RepairTab = (typeof repairTabs)[number];

/** The same split as repairStage(); a declined price means it goes back. */
export const atTab: Record<RepairTab, Prisma.RepairJobWhereInput> = {
  CHECK: { status: "RECEIVED" },
  QUOTE: {
    status: "CHECKED",
    OR: [{ quotationId: null }, { quotation: { status: "DRAFT" } }],
  },
  ANSWER: { status: "CHECKED", quotation: { status: "SENT" } },
  REPAIR: {
    OR: [
      { status: "REPAIRING" },
      {
        status: "CHECKED",
        quotation: { status: { in: ["ACCEPTED", "INVOICED"] } },
      },
    ],
  },
  RETURN: {
    OR: [
      { status: "READY" },
      { status: "CHECKED", quotation: { status: "DECLINED" } },
    ],
  },
  RETURNED: { status: "RETURNED" },
};

/** Still here. */
export const openRepairs = {
  status: { not: "RETURNED" },
} satisfies Prisma.RepairJobWhereInput;

export const lateRepairs = (today: string) =>
  ({
    ...openRepairs,
    promisedOn: { lt: day(today) },
  }) satisfies Prisma.RepairJobWhereInput;

/** What a line on a list needs, with the stage worked out. */
export const repairLineSelect = {
  id: true,
  number: true,
  status: true,
  outcome: true,
  name: true,
  company: true,
  phone: true,
  productName: true,
  brand: true,
  model: true,
  serial: true,
  problem: true,
  receivedOn: true,
  promisedOn: true,
  finishedOn: true,
  returnedOn: true,
  engineer: { select: { name: true } },
  quotation: {
    select: { id: true, number: true, status: true, sentAt: true },
  },
} satisfies Prisma.RepairJobSelect;

type LineRow = Prisma.RepairJobGetPayload<{ select: typeof repairLineSelect }>;

export const toRepairLine = (r: LineRow) => ({
  ...r,
  stage: repairStage(r),
  receivedOn: dayOf(r.receivedOn),
  promisedOn: r.promisedOn ? dayOf(r.promisedOn) : null,
  finishedOn: r.finishedOn ? dayOf(r.finishedOn) : null,
  returnedOn: r.returnedOn ? dayOf(r.returnedOn) : null,
});

export type RepairLine = ReturnType<typeof toRepairLine>;

/* ----------------------------------------------------------------- list */

export async function getRepairFigures() {
  const staff = await requireStaff();
  await io();
  const today = dhakaToday();
  const [check, price, repair, ready, late, returned] = await Promise.all([
    prisma.repairJob.count({ where: atTab.CHECK }),
    prisma.repairJob.count({
      where: { OR: [atTab.QUOTE, atTab.ANSWER] },
    }),
    prisma.repairJob.count({ where: atTab.REPAIR }),
    prisma.repairJob.count({ where: atTab.RETURN }),
    prisma.repairJob.count({ where: lateRepairs(today) }),
    prisma.repairJob.findMany({
      where: {
        status: "RETURNED",
        returnedOn: { gte: day(addDays(today, -89)) },
      },
      select: { receivedOn: true, returnedOn: true },
    }),
  ]);
  const days = returned.map(
    (r) =>
      ((r.returnedOn as Date).getTime() - r.receivedOn.getTime()) / 86_400_000,
  );
  return {
    staff,
    check,
    price,
    repair,
    ready,
    late,
    /** Given back in the last 90 days, and how long those took on average. */
    returned: returned.length,
    days: days.length
      ? Math.round(days.reduce((a, b) => a + b, 0) / days.length)
      : null,
  };
}

export async function listRepairs(params: {
  status?: string;
  q?: string;
  page?: string;
}) {
  await requireStaff();
  await io();
  const today = dhakaToday();
  const late = params.status === "LATE";
  const show = repairTabs.find((t) => t === params.status);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const term = params.q?.trim().slice(0, 100);
  const phone = term ? normalisePhone(term) : null;
  const like = { contains: term, mode: "insensitive" as const };
  const search: Prisma.RepairJobWhereInput = term
    ? {
        OR: [
          { number: like },
          { serial: like },
          { productName: like },
          { brand: like },
          { model: like },
          { name: like },
          { company: like },
          { quotation: { number: like } },
          ...(phone ? [{ phone }] : []),
        ],
      }
    : {};
  const where = {
    AND: [search, late ? lateRepairs(today) : show ? atTab[show] : {}],
  };
  const [rows, total, all, ...counts] = await Promise.all([
    prisma.repairJob.findMany({
      where,
      orderBy: [{ receivedOn: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: repairLineSelect,
    }),
    prisma.repairJob.count({ where }),
    prisma.repairJob.count(),
    ...repairTabs.map((t) => prisma.repairJob.count({ where: atTab[t] })),
  ]);
  return {
    rows: rows.map(toRepairLine),
    total,
    all,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    show,
    late,
    counts: Object.fromEntries(
      repairTabs.map((t, i) => [t, counts[i]]),
    ) as Record<RepairTab, number>,
  };
}

/* -------------------------------------------------------------- one job */

export async function getRepair(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const r = await prisma.repairJob.findUnique({
    where: { id },
    include: {
      engineer: { select: { name: true } },
      createdBy: { select: { name: true } },
      quotation: {
        select: {
          id: true,
          number: true,
          status: true,
          total: true,
          validUntil: true,
          order: { select: { id: true, number: true, status: true } },
        },
      },
      deliveryItem: {
        select: {
          delivery: {
            select: {
              id: true,
              number: true,
              status: true,
              date: true,
              receivedBy: true,
            },
          },
        },
      },
      certificates: {
        orderBy: { createdAt: "desc" },
        select: { id: true, number: true, endDate: true, voidedAt: true },
      },
    },
  });
  if (!r) return null;
  const orderId = r.quotation?.order?.id;
  const [invoices, visit, before] = await Promise.all([
    r.quotation
      ? prisma.invoice.findMany({
          where: {
            status: { not: "VOID" },
            OR: [
              { quotationId: r.quotation.id },
              ...(orderId ? [{ orderId }] : []),
            ],
          },
          orderBy: { number: "asc" },
          select: {
            id: true,
            number: true,
            status: true,
            dueDate: true,
            total: true,
            credited: true,
            amountPaid: true,
            allocations: {
              select: { payment: { select: { id: true, number: true } } },
            },
          },
        })
      : [],
    prisma.repairJob.findMany({
      where: { visitId: r.visitId, id: { not: id } },
      orderBy: { number: "asc" },
      select: repairLineSelect,
    }),
    // The same piece, here before
    r.serial
      ? prisma.repairJob.findMany({
          where: {
            id: { not: id },
            serial: { equals: r.serial, mode: "insensitive" },
          },
          orderBy: { receivedOn: "desc" },
          take: 5,
          select: repairLineSelect,
        })
      : [],
  ]);
  return {
    ...r,
    stage: repairStage(r),
    receivedOn: dayOf(r.receivedOn),
    promisedOn: r.promisedOn ? dayOf(r.promisedOn) : null,
    finishedOn: r.finishedOn ? dayOf(r.finishedOn) : null,
    returnedOn: r.returnedOn ? dayOf(r.returnedOn) : null,
    /** The challan it goes back on. */
    challan: r.deliveryItem?.delivery ?? null,
    invoices,
    visit: visit.map(toRepairLine),
    before: before.map(toRepairLine),
  };
}

export type RepairView = NonNullable<Awaited<ReturnType<typeof getRepair>>>;

/** An edit, or a new receipt (for ?customer=). */
export async function repairValues(from: {
  id?: string;
  customer?: string;
}): Promise<RepairFormValues | null> {
  await requireStaff();
  if (from.id) {
    if (!UUID.test(from.id)) return null;
    const r = await prisma.repairJob.findUnique({ where: { id: from.id } });
    if (!r) return null;
    const others = await prisma.repairJob.findMany({
      where: { visitId: r.visitId, id: { not: r.id } },
      orderBy: { number: "asc" },
      select: { number: true },
    });
    const checked = r.status !== "RECEIVED";
    return {
      id: r.id,
      number: r.number,
      customerId: r.customerId,
      name: r.name,
      company: r.company ?? "",
      phone: formatPhone(r.phone),
      address: r.address ?? "",
      receivedOn: dayOf(r.receivedOn),
      broughtBy: r.broughtBy ?? "",
      promisedOn: r.promisedOn ? dayOf(r.promisedOn) : "",
      items: [
        {
          key: r.id,
          productName: r.productName,
          brand: r.brand ?? "",
          model: r.model ?? "",
          serial: r.serial ?? "",
          problem: r.problem,
          accessories: r.accessories ?? "",
          condition: r.condition ?? "",
        },
      ],
      together: others.map((o) => o.number),
      findings: checked ? (r.findings ?? "") : null,
      workDone: r.outcome ? (r.workDone ?? "") : null,
      partsReplaced: r.outcome === "REPAIRED" ? (r.partsReplaced ?? "") : null,
    };
  }
  const [counter, customer] = await Promise.all([
    peekDocumentCounter("repairJob"),
    from.customer && UUID.test(from.customer)
      ? prisma.customer.findUnique({ where: { id: from.customer } })
      : null,
  ]);
  return {
    id: null,
    number: counter.preview,
    customerId: customer?.id ?? null,
    name: customer?.name ?? "",
    company: customer?.company ?? "",
    phone: customer ? formatPhone(customer.phone) : "",
    address: customer?.address ?? customer?.city ?? "",
    receivedOn: dhakaToday(),
    broughtBy: "",
    promisedOn: "",
    items: [emptyRepairItem("first")],
    together: [],
    findings: null,
    workDone: null,
    partsReplaced: null,
  };
}

/**
 * Jobs that need a price on paper: checked ones, and those agreed by phone, whose sales order
 * and invoice are made from the quotation too.
 */
const needsPrice = {
  quotationId: null,
  free: false,
  OR: [
    { status: { in: ["CHECKED", "REPAIRING"] } },
    { status: { in: ["READY", "RETURNED"] }, outcome: "REPAIRED" },
  ],
} satisfies Prisma.RepairJobWhereInput;

/** Those from the same visit: one quotation covers them all. */
export async function repairsToQuote(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return [];
  const r = await prisma.repairJob.findUnique({
    where: { id },
    select: { visitId: true },
  });
  if (!r) return [];
  const rows = await prisma.repairJob.findMany({
    where: { visitId: r.visitId, ...needsPrice },
    orderBy: { number: "asc" },
    include: { customer: true },
  });
  // The one asked for has its price already, or isn't checked yet
  return rows.some((j) => j.id === id) ? rows : [];
}

/** A repaired job for a new warranty certificate; null when it can't have one. */
export async function repairToCertify(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  return prisma.repairJob.findFirst({
    where: {
      id,
      outcome: "REPAIRED",
      certificates: { none: { voidedAt: null } },
    },
  });
}

/* ---------------------------------------------------- with its challan */

/**
 * Everything from the same visit that can go back on a challan without a sales order, and
 * what's on that challan already. Empty when this job can't.
 */
export async function repairsToReturn(
  from: { job: string } | { delivery: string },
  db: Db = prisma,
) {
  const first = await db.repairJob.findFirst({
    where:
      "job" in from
        ? { id: from.job }
        : { deliveryItem: { deliveryId: from.delivery } },
    select: { visitId: true },
  });
  if (!first) return [];
  const deliveryId = "delivery" in from ? from.delivery : null;
  const rows = await db.repairJob.findMany({
    where: { visitId: first.visitId },
    orderBy: { number: "asc" },
    include: {
      quotation: {
        select: { status: true, order: { select: { status: true } } },
      },
      deliveryItem: true,
    },
  });
  const open = rows.filter((r) =>
    r.deliveryItem
      ? r.deliveryItem.deliveryId === deliveryId
      : challanFrom({ ...r, stage: repairStage(r) }) === "JOB",
  );
  return "job" in from && !open.some((r) => r.id === from.job) ? [] : open;
}

/** One of those as a challan line, in the shape of an order line. */
export const repairLine = (
  r: Awaited<ReturnType<typeof repairsToReturn>>[number],
): OrderLine => ({
  orderItemId: r.id,
  productId: null,
  name: shownGear(r).productName,
  model: r.model ?? "",
  brand: r.brand ?? "",
  unit: "pcs",
  inTheBox: r.accessories ?? "",
  ordered: 1,
  delivered: 0,
  repairs: [
    {
      id: r.id,
      number: r.number,
      serial: r.serial,
      accessories: r.accessories,
      ready: true,
      away: false,
    },
  ],
});

/**
 * The customer has received a challan: the equipment on it is returned. Runs in the challan's
 * transaction.
 */
export async function returnWithChallan(
  tx: Db,
  challan: { id: string; number: string },
  to: { on: string; by: string },
  staffId: string,
) {
  await tx.$queryRaw`SELECT r.id FROM repair_jobs r JOIN delivery_items i ON i.id = r."deliveryItemId" WHERE i."deliveryId" = ${challan.id} ORDER BY r.id FOR UPDATE OF r`;
  const jobs = await tx.repairJob.findMany({
    where: {
      deliveryItem: { deliveryId: challan.id },
      status: { not: "RETURNED" },
    },
    include: { quotation: { select: { status: true } } },
  });
  for (const r of jobs) {
    const stage = repairStage(r);
    if (!goesBack(stage)) refuse(`Repair job ${r.number} isn't finished yet.`);
    const declined = stage === "DECLINED";
    const from = dayOf(r.finishedOn ?? r.receivedOn);
    if (to.on < from)
      refuse(
        `Repair job ${r.number} was ${r.finishedOn ? "finished" : "received"} on ${formatDay(from)}: pick that day or later.`,
      );
    await tx.repairJob.update({
      where: { id: r.id },
      data: {
        status: "RETURNED",
        returnedOn: day(to.on),
        returnedTo: to.by,
        ...(declined ? declinedResult(day(to.on)) : {}),
      },
    });
    await tx.activity.create({
      data: {
        subjectType: "REPAIR",
        subjectId: r.id,
        staffId,
        action: "status",
        detail: `Returned to ${to.by} with delivery challan ${challan.number}`,
      },
    });
  }
}

/** What's recorded when equipment goes back because the price was declined. */
export const declinedResult = (on: Date) => ({
  outcome: "NOT_REPAIRED" as const,
  finishedOn: on,
  workDone: DECLINED_REASON,
  partsReplaced: null,
});

/* -------------------------------------------------- with its quotation */

/** Called by the quotation save: the jobs whose price it is. */
export async function linkRepairsToQuotation(
  ids: string[],
  quotation: { id: string; number: string },
) {
  const staff = await requireStaff();
  for (const id of ids) {
    const { count } = await prisma.repairJob.updateMany({
      where: { id, ...needsPrice },
      data: { quotationId: quotation.id },
    });
    if (count)
      await logActivity(
        "REPAIR",
        id,
        staff.id,
        "quotation",
        `Quotation ${quotation.number} prepared`,
      );
  }
}

// src/lib/repairs/repairs.ts
// Rules shared by the repair job pages (client) and their server code: where a job stands,
// what comes next, and the form's shape. No database access here.
import { caps, shownName } from "@/lib/catalog/naming";
import type {
  OrderStatus,
  QuotationStatus,
  RepairOutcome,
  RepairStatus,
} from "../../../generated/prisma/enums";

/**
 * Where a job stands. Whether the price was sent, accepted or declined comes from its
 * quotation, so the two can never disagree.
 */
export type RepairStage =
  | "CHECK"
  | "QUOTE"
  | "ANSWER"
  | "REPAIR"
  | "DECLINED"
  | "READY"
  | "RETURNED";

export function repairStage(r: {
  status: RepairStatus;
  quotation: { status: QuotationStatus } | null;
}): RepairStage {
  switch (r.status) {
    case "RECEIVED":
      return "CHECK";
    case "REPAIRING":
      return "REPAIR";
    case "READY":
      return "READY";
    case "RETURNED":
      return "RETURNED";
    case "CHECKED":
      switch (r.quotation?.status) {
        case "SENT":
          return "ANSWER";
        case "ACCEPTED":
        case "INVOICED":
          return "REPAIR";
        case "DECLINED":
          return "DECLINED";
        default:
          return "QUOTE";
      }
  }
}

export const stageName: Record<RepairStage, string> = {
  CHECK: "To check",
  QUOTE: "To quote",
  ANSWER: "Price sent",
  REPAIR: "To repair",
  DECLINED: "Price declined",
  READY: "Ready to return",
  RETURNED: "Returned",
};

export const stageTone = {
  CHECK: "blue",
  QUOTE: "amber",
  ANSWER: "violet",
  REPAIR: "amber",
  DECLINED: "red",
  READY: "green",
  RETURNED: "gray",
} as const satisfies Record<RepairStage, string>;

/** What the button on its line in the list says. */
export const stageStep: Record<RepairStage, string> = {
  CHECK: "Record check",
  QUOTE: "Make quotation",
  ANSWER: "Open job",
  REPAIR: "Record repair",
  DECLINED: "Give it back",
  READY: "Give it back",
  RETURNED: "Open job",
};

/** Still here. */
export const inWorkshop = (stage: RepairStage) => stage !== "RETURNED";

/** The day it was promised for has passed and it's still here. */
export const isLate = (
  r: { stage: RepairStage; promisedOn: string | null },
  today: string,
) => inWorkshop(r.stage) && r.promisedOn !== null && r.promisedOn < today;

/** The five steps on the job page. */
export function repairSteps(r: {
  stage: RepairStage;
  outcome: RepairOutcome | null;
  free: boolean;
}) {
  const at = {
    CHECK: 1,
    QUOTE: 2,
    ANSWER: 2,
    REPAIR: 3,
    DECLINED: 4,
    READY: 4,
    RETURNED: 5,
  }[r.stage];
  const not = r.outcome === "NOT_REPAIRED" || r.stage === "DECLINED";
  const titles = {
    received: "Received",
    checked: "Checked",
    price: r.free ? "No charge" : "Price agreed",
    repaired: "Repaired",
    returned: "Returned",
  };
  return Object.entries(titles).map(([key, title], i) => ({
    key: key as keyof typeof titles,
    title: not && key === "repaired" ? "Not repaired" : title,
    state:
      not && key === "price"
        ? ("skipped" as const)
        : i < at
          ? ("done" as const)
          : i === at
            ? ("active" as const)
            : ("todo" as const),
  }));
}

/** "FLUKE 87V Digital multimeter", without saying the brand or model twice. */
export function equipmentName(e: {
  productName: string;
  brand: string | null;
  model: string | null;
}) {
  const has = (part: string) =>
    e.productName.toLowerCase().includes(part.toLowerCase());
  return [
    e.brand && !has(e.brand) ? caps(e.brand) : null,
    e.model && !has(e.model) ? caps(e.model) : null,
    shownName(e.productName, e.brand, e.model),
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * What the delivery challan for this piece is made from: its sales order; the job itself,
 * when there's nothing to pay; or a price has to be written down first. Null while it isn't
 * going back yet.
 */
export function challanFrom(r: {
  stage: RepairStage;
  outcome: RepairOutcome | null;
  free: boolean;
  quotation: { order: { status: OrderStatus } | null } | null;
}): "ORDER" | "JOB" | "PRICE" | null {
  if (!goesBack(r.stage)) return null;
  const order = r.quotation?.order;
  if (order && order.status !== "CANCELLED") return "ORDER";
  return r.outcome === "REPAIRED" && !r.free && !order ? "PRICE" : "JOB";
}

/** Finished one way or the other, so it can be on a challan. */
export const goesBack = (stage: RepairStage) =>
  stage === "READY" || stage === "DECLINED" || stage === "RETURNED";

export const DECLINED_REASON =
  "The customer didn't want the repair at this price.";

export const STOPPED_REASON = "The customer didn't want the repair.";

export const DEFAULT_RECEIPT_NOTE = `Please bring this receipt when you collect your equipment.
We tell you the price before we repair anything. If you don't want the repair, you get the equipment back as it is.`;

/* ------------------------------------------------------------- the form */

export type RepairItemValues = {
  /** Only to tell the blocks on the form apart. */
  key: string;
  productName: string;
  brand: string;
  model: string;
  serial: string;
  problem: string;
  /** One per line. */
  accessories: string;
  condition: string;
};

/** Dates as YYYY-MM-DD. */
export type RepairFormValues = {
  id: string | null;
  /** Its number, or the one the first new job gets. */
  number: string;
  customerId: string | null;
  name: string;
  company: string;
  phone: string;
  address: string;
  receivedOn: string;
  broughtBy: string;
  promisedOn: string;
  /** Several on a new receipt; one when editing. */
  items: RepairItemValues[];
  /** Other jobs from the same visit: they share the customer and the date. */
  together: string[];
  /** What was filled in later, null until that step is done. */
  findings: string | null;
  workDone: string | null;
  partsReplaced: string | null;
};

export const emptyRepairItem = (key: string): RepairItemValues => ({
  key,
  productName: "",
  brand: "",
  model: "",
  serial: "",
  problem: "",
  accessories: "",
  condition: "",
});

export const MAX_REPAIR_ITEMS = 20;

// src/lib/todo/todo.ts
// What belongs on the to-do list and how it reads. Dates are Bangladesh days, "YYYY-MM-DD".
// Pure rules shared by the list, the overview and the morning email. No database access here.
import { daysBetween } from "@/lib/invoices/terms";
import { addDays, formatDay } from "@/lib/quotations/dates";
import type { TodoKind } from "../../../generated/prisma/enums";

/** Kinds with a stored reminder, plus customers, whose follow-up date is on their record. */
export type TodoGroupKey = "CUSTOMER" | TodoKind;

/** In the order they're listed: what customers are waiting for, then money, then stock. */
export const todoGroups: {
  key: TodoGroupKey;
  /** The anchor on the to-do page. */
  id: string;
  title: string;
  /** Under the title: what puts something here. */
  hint: (days: number) => string;
  one: string;
  many: string;
}[] = [
  {
    key: "CUSTOMER",
    id: "customers",
    title: "Customers to follow up",
    hint: () => "Their follow-up date is today or has passed.",
    one: "customer to follow up",
    many: "customers to follow up",
  },
  {
    key: "ORDER",
    id: "orders",
    title: "Orders to confirm",
    hint: () => "Call the customer, then confirm or cancel the order.",
    one: "order to confirm",
    many: "orders to confirm",
  },
  {
    key: "LEAD",
    id: "leads",
    title: "Leads waiting",
    hint: (days) =>
      `New ones, and those contacted ${plural(days, "day")} ago or more with no quotation yet.`,
    one: "lead waiting",
    many: "leads waiting",
  },
  {
    key: "QUOTATION",
    id: "quotations",
    title: "Quotations to chase",
    hint: (days) =>
      `No answer after ${plural(days, "day")}, about to expire, or accepted and waiting for the next step.`,
    one: "quotation to chase",
    many: "quotations to chase",
  },
  {
    key: "INVOICE",
    id: "invoices",
    title: "Invoices to collect",
    hint: () => `Overdue, or due in the next ${SOON} days.`,
    one: "invoice to collect",
    many: "invoices to collect",
  },
  {
    key: "BILL",
    id: "bills",
    title: "Supplier bills to pay",
    hint: () => `Past their pay-by date, or due in the next ${SOON} days.`,
    one: "supplier bill to pay",
    many: "supplier bills to pay",
  },
  {
    key: "STOCK",
    id: "stock",
    title: "Stock running low",
    hint: () => "At or below the reorder level set on the product.",
    one: "product running low",
    many: "products running low",
  },
];

/** Days ahead that money due is announced. */
export const SOON = 3;
/** A quotation this many days past its last valid day drops off by itself. */
export const FORGET_AFTER = 60;
/** A supplier's bill without a pay-by date is brought up after this many days. */
export const UNDATED_BILL_DAYS = 30;

export const plural = (n: number, word: string) =>
  `${n} ${n === 1 ? word : `${word}s`}`;

export type TodoTone = "red" | "amber" | "gray";
export type Reason = {
  text: string;
  tone: TodoTone /** Oldest first. */;
  day: string;
};

export type TodoItem = {
  kind: TodoGroupKey;
  /** The lead, order, quotation, invoice, purchase, product or customer. */
  id: string;
  href: string;
  /** Who or what: the company, the person, the product. */
  title: string;
  /** Its number, and anything else that tells it apart. */
  detail: string;
  reason: Reason;
  /** Written by whoever put it off. */
  note: string | null;
  /** What's owed, or the offer's value. */
  amount: string | null;
  phone: string | null;
  /** Opens in WhatsApp, for staff to check and send. */
  message: string | null;
};

/** Something put off until a later day. */
export type LaterItem = Omit<TodoItem, "reason" | "message"> & { on: string };

export type Todo = {
  today: string;
  /** Days without an answer before a quotation or lead is listed (Settings). */
  days: number;
  groups: { key: TodoGroupKey; items: TodoItem[] }[];
  /** Everything in the groups. */
  count: number;
  later: LaterItem[];
};

/** A sent or accepted quotation; null when there's nothing to do about it yet. */
export function quotationReason(
  q: {
    accepted: boolean;
    /** The day it was sent (or accepted). */
    since: string;
    validUntil: string;
  },
  today: string,
  days: number,
): Reason | null {
  const waited = daysBetween(q.since, today);
  if (q.accepted)
    return {
      text: "Accepted: make the sales order or invoice",
      tone: "red",
      day: q.since,
    };
  const left = daysBetween(today, q.validUntil);
  if (left < -FORGET_AFTER) return null;
  if (left < 0)
    return {
      text: `Expired ${formatDay(q.validUntil)}, no answer`,
      tone: "amber",
      day: q.since,
    };
  if (left <= SOON && waited > 0)
    return {
      text: left === 0 ? "Expires today" : `Expires in ${plural(left, "day")}`,
      tone: "red",
      day: q.since,
    };
  return waited >= days
    ? {
        text: `No answer for ${plural(waited, "day")}`,
        tone: "amber",
        day: q.since,
      }
    : null;
}

export function leadReason(
  l: { isNew: boolean; since: string; quoted: boolean },
  today: string,
  days: number,
): Reason | null {
  const waited = daysBetween(l.since, today);
  if (l.isNew)
    return {
      text:
        waited === 0
          ? "New today, no reply yet"
          : `No reply for ${plural(waited, "day")}`,
      tone: waited >= 1 ? "red" : "amber",
      day: l.since,
    };
  return !l.quoted && waited >= days
    ? {
        text: `Contacted ${plural(waited, "day")} ago, no quotation yet`,
        tone: "amber",
        day: l.since,
      }
    : null;
}

/** Money due on a day, ours to collect or ours to pay. */
export function dueReason(due: string, today: string): Reason | null {
  const left = daysBetween(today, due);
  if (left > SOON) return null;
  return {
    text:
      left < 0
        ? `${plural(-left, "day")} overdue`
        : left === 0
          ? "Due today"
          : `Due in ${plural(left, "day")}`,
    tone: left < 0 ? "red" : "amber",
    day: due,
  };
}

/** A supplier's bill; without a pay-by date it comes up a month after the bill. */
export function billReason(
  b: { due: string | null; since: string },
  today: string,
): Reason | null {
  if (b.due) return dueReason(b.due, today);
  return daysBetween(b.since, today) >= UNDATED_BILL_DAYS
    ? {
        text: `Unpaid since ${formatDay(b.since)}, no pay-by date`,
        tone: "amber",
        day: b.since,
      }
    : null;
}

/** Someone asked to be reminded, and nothing else puts it on the list. */
export const reminderReason = (on: string, today: string): Reason => ({
  text: on === today ? "Reminder for today" : `Reminder from ${formatDay(on)}`,
  tone: on < today ? "red" : "amber",
  day: on,
});

/** Quick choices for putting something off. */
export const laterChoices = (today: string) => [
  { label: "Tomorrow", day: addDays(today, 1) },
  { label: "3 days", day: addDays(today, 3) },
  { label: "1 week", day: addDays(today, 7) },
  { label: "2 weeks", day: addDays(today, 14) },
];

/** As far ahead as a reminder can be set. */
export const lastReminderDay = (today: string) => addDays(today, 366);

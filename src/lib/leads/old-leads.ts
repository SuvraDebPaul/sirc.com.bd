// src/lib/leads/old-leads.ts
// The privacy policy promises: "Quotation requests that did not lead to an order are
// deleted after two years." The nightly job keeps that promise, right after its backup.
// The customer goes too when there's nothing else about them; quotations always stay.
import "server-only";
import type { Prisma } from "@db/client";
import { dayDate, dhakaToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

/** As written in the privacy policy (/admin/legal): change both together. */
export const LEAD_KEEP_YEARS = 2;

/** More than this wait for the next night, so one run never takes too long. */
const AT_ONCE = 500;

/** How the customer's history remembers a deleted lead, and how the customer is found. */
const LEAD_DELETED = "lead-deleted";

const keptSince = (now: Date) => {
  const day = new Date(now);
  day.setUTCFullYear(day.getUTCFullYear() - LEAD_KEEP_YEARS);
  return day;
};

/** Old enough, didn't lead to an order, and nobody is still working on it. */
async function outdatedLeads(
  db: Prisma.TransactionClient,
  now: Date,
): Promise<Prisma.QuoteRequestWhereInput> {
  const today = dayDate(dhakaToday(now));
  const reminders = await db.reminder.findMany({
    where: { kind: "LEAD", remindAt: { gte: today } },
    select: { subjectId: true },
  });
  return {
    createdAt: { lt: keptSince(now) },
    status: { not: "WON" },
    id: { notIn: reminders.map((r) => r.subjectId) },
    quotations: {
      none: {
        OR: [
          // It led to an order, an invoice or a repair
          { status: { in: ["ACCEPTED", "INVOICED"] } },
          { orderId: { not: null } },
          { invoices: { some: {} } },
          { customerPo: { isNot: null } },
          { repairJobs: { some: {} } },
          // The customer can still say yes
          { status: { in: ["DRAFT", "SENT"] }, validUntil: { gte: today } },
        ],
      },
    },
  };
}

/**
 * Customers whose request was deleted, with nothing else on file and no contact, note or
 * change for as long. A table that gets a customer has to be added here (there's a test).
 */
async function forgottenCustomers(
  db: Prisma.TransactionClient,
  now: Date,
): Promise<Prisma.CustomerWhereInput> {
  const since = keptSince(now);
  const asked = await db.activity.findMany({
    where: { subjectType: "CUSTOMER", action: LEAD_DELETED },
    distinct: ["subjectId"],
    select: { subjectId: true },
  });
  const ids = asked.map((a) => a.subjectId);
  const recent = await db.activity.findMany({
    where: {
      subjectType: "CUSTOMER",
      subjectId: { in: ids },
      action: { not: LEAD_DELETED },
      createdAt: { gte: since },
    },
    distinct: ["subjectId"],
    select: { subjectId: true },
  });
  const busy = new Set(recent.map((a) => a.subjectId));
  return {
    id: { in: ids.filter((id) => !busy.has(id)) },
    lastSeenAt: { lt: since },
    // A call that was planned and not made yet still counts
    OR: [{ followUpAt: null }, { followUpAt: { lt: since } }],
    quoteRequests: { none: {} },
    quotations: { none: {} },
    purchaseOrders: { none: {} },
    orders: { none: {} },
    deliveries: { none: {} },
    invoices: { none: {} },
    payments: { none: {} },
    refunds: { none: {} },
    repairJobs: { none: {} },
    warranties: { none: {} },
  };
}

/** How many leads the next run deletes. */
export const countOldLeads = async (now = new Date()) =>
  prisma.quoteRequest.count({ where: await outdatedLeads(prisma, now) });

async function deleteLeads(tx: Prisma.TransactionClient, now: Date) {
  const leads = await tx.quoteRequest.findMany({
    where: await outdatedLeads(tx, now),
    orderBy: { createdAt: "asc" },
    take: AT_ONCE,
    select: { id: true, reference: true, customerId: true },
  });
  if (!leads.length) return 0;
  const ids = leads.map((l) => l.id);
  // A note on the lead was contact with the customer too: remember when
  const worked = await tx.activity.groupBy({
    by: ["subjectId"],
    where: {
      subjectType: "LEAD",
      subjectId: { in: ids },
      createdAt: { gte: keptSince(now) },
    },
    _max: { createdAt: true },
  });
  for (const { subjectId, _max } of worked) {
    const customerId = leads.find((l) => l.id === subjectId)?.customerId;
    if (customerId && _max.createdAt)
      await tx.customer.updateMany({
        where: { id: customerId, lastSeenAt: { lt: _max.createdAt } },
        data: { lastSeenAt: _max.createdAt },
      });
  }
  // Notes and reminders only hold the lead's id, so they don't go by themselves
  await tx.activity.deleteMany({
    where: { subjectType: "LEAD", subjectId: { in: ids } },
  });
  await tx.reminder.deleteMany({
    where: { kind: "LEAD", subjectId: { in: ids } },
  });
  await tx.quoteRequest.deleteMany({ where: { id: { in: ids } } });
  await tx.activity.createMany({
    data: leads.flatMap((l) =>
      l.customerId
        ? {
            subjectType: "CUSTOMER" as const,
            subjectId: l.customerId,
            action: LEAD_DELETED,
            detail: `Lead ${l.reference} deleted after ${LEAD_KEEP_YEARS} years`,
          }
        : [],
    ),
  });
  return leads.length;
}

async function deleteCustomers(tx: Prisma.TransactionClient, now: Date) {
  const customers = await tx.customer.findMany({
    where: await forgottenCustomers(tx, now),
    take: AT_ONCE,
    select: { id: true },
  });
  if (!customers.length) return 0;
  const ids = customers.map((c) => c.id);
  await tx.activity.deleteMany({
    where: { subjectType: "CUSTOMER", subjectId: { in: ids } },
  });
  // Their contact persons go with them
  await tx.customer.deleteMany({ where: { id: { in: ids } } });
  return customers.length;
}

/** Deletes both with their notes and reminders. Returns how many there were. */
export const deleteOldLeads = (now = new Date()) =>
  prisma.$transaction(
    async (tx) => ({
      leads: await deleteLeads(tx, now),
      customers: await deleteCustomers(tx, now),
    }),
    // If someone saves one of them at this very moment, nothing is deleted until tomorrow
    { isolationLevel: "RepeatableRead", maxWait: 15_000, timeout: 60_000 },
  );

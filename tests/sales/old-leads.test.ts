// tests/sales/old-leads.test.ts
// Leads older than two years that never became an order are deleted at night, and customers
// with nothing else on file. Everything else stays, and nothing goes when the backup failed.
import type { LeadStatus, Prisma, QuotationStatus } from "@db/client";
import { GET } from "@/app/api/cron/backup/route";
import { getBackups } from "@/lib/admin/settings/backups";
import { addDays, dayDate } from "@/lib/dates";
import { countOldLeads, deleteOldLeads } from "@/lib/leads/old-leads";
import { prisma } from "@/lib/prisma";
import { check, is, test, today } from "../helpers";

const DAY = 86_400_000;
const twoYearsAgo = new Date();
twoYearsAgo.setUTCFullYear(twoYearsAgo.getUTCFullYear() - 2);
/** Days past the two years; minus means not there yet. */
const past = (days: number) => new Date(twoYearsAgo.getTime() - days * DAY);

let made = 0;

test(async () => {
  const [customer, order, invoice, repair] = await Promise.all([
    prisma.customer.create({
      data: { phone: "+8801799000222", name: "Old Lead" },
    }),
    prisma.order.findFirstOrThrow({ where: { quotation: null } }),
    prisma.invoice.findFirstOrThrow({ where: { quotationId: null } }),
    prisma.repairJob.findFirstOrThrow(),
  ]);
  // Orders and the like let go of their customer without a word, so the clean-up has to
  // look at every table that has one. A new one? Add it to forgottenCustomers() and here.
  const linked = await prisma.$queryRaw<{ name: string }[]>`
    SELECT conrelid::regclass::text AS name FROM pg_constraint
    WHERE confrelid = 'customers'::regclass ORDER BY 1`;
  is(
    "Tables with a customer",
    linked.map((t) => t.name),
    [
      "customer_contacts",
      "customer_pos",
      "deliveries",
      "invoices",
      "orders",
      "payments_received",
      "quotations",
      "quote_requests",
      "refunds",
      "repair_jobs",
      "warranty_certificates",
    ],
  );

  const lead = (
    createdAt: Date,
    status: LeadStatus = "LOST",
    customerId = customer.id,
  ) =>
    prisma.quoteRequest.create({
      data: {
        reference: `TEST-OLD-${++made}`,
        kind: "PRODUCT",
        status,
        createdAt,
        name: "Old Lead",
        phone: customer.phone,
        customerId,
        items: { create: { productName: "Clamp meter" } },
      },
    });
  const quotation = (
    quoteRequestId: string,
    status: QuotationStatus,
    validUntil = addDays(today, -600),
    more: { orderId?: string } = {},
  ) =>
    prisma.quotation.create({
      data: {
        number: `TEST-QT-${++made}`,
        publicToken: `test-old-${made}`,
        customerId: customer.id,
        quoteRequestId,
        status,
        name: "Old Lead",
        phone: customer.phone,
        subtotal: 100,
        total: 100,
        validUntil: dayDate(validUntil),
        ...more,
      },
    });
  const remind = (subjectId: string, day: string) =>
    prisma.reminder.create({
      data: { kind: "LEAD", subjectId, remindAt: dayDate(day), note: "Call" },
    });

  const before = {
    due: await countOldLeads(),
    leads: await prisma.quoteRequest.count(),
  };

  // These go
  const lost = await lead(past(1));
  const spam = await lead(past(400), "SPAM");
  const forgotten = await lead(past(30), "NEW");
  const quoted = await lead(past(30), "QUOTED");
  const lapsed = await quotation(quoted.id, "SENT");
  const declined = await lead(past(30));
  await quotation(declined.id, "DECLINED", addDays(today, 10));
  const reminded = await lead(past(30), "CONTACTED");
  await remind(reminded.id, addDays(today, -1));
  await prisma.activity.createMany({
    data: [lost, reminded].map((l) => ({
      subjectType: "LEAD" as const,
      subjectId: l.id,
      action: "note",
      detail: "Asked for a discount",
    })),
  });
  const gone = [lost, spam, forgotten, quoted, declined, reminded];

  // These stay
  const young = await lead(past(-1));
  const won = await lead(past(500), "WON");
  const accepted = await lead(past(30));
  await quotation(accepted.id, "ACCEPTED");
  const invoiced = await lead(past(30));
  await quotation(invoiced.id, "INVOICED");
  const ordered = await lead(past(30));
  await quotation(ordered.id, "SENT", undefined, { orderId: order.id });
  const billed = await lead(past(30));
  const billedQuote = await quotation(billed.id, "SENT");
  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { quotationId: billedQuote.id },
  });
  const repaired = await lead(past(30));
  const repairQuote = await quotation(repaired.id, "SENT");
  await prisma.repairJob.update({
    where: { id: repair.id },
    data: { quotationId: repairQuote.id },
  });
  const withPo = await lead(past(30), "QUOTED");
  const poQuote = await quotation(withPo.id, "SENT");
  await prisma.customerPo.create({
    data: {
      number: "TEST-OLD-PO",
      date: dayDate(today),
      customerId: customer.id,
      quotationId: poQuote.id,
    },
  });
  const open = await lead(past(30), "QUOTED");
  await quotation(open.id, "SENT", today);
  const later = await lead(past(30), "CONTACTED");
  await remind(later.id, today);
  const kept = {
    young,
    won,
    accepted,
    invoiced,
    ordered,
    billed,
    repaired,
    withPo,
    open,
    later,
  };
  const total = before.leads + gone.length + Object.keys(kept).length;

  is("Counted", await countOldLeads(), before.due + gone.length);
  is("On the page", (await getBackups()).oldLeads, before.due + gone.length);

  // Customers with one old lead each: only the first two have nothing else
  const person = async (more: Prisma.CustomerUncheckedCreateInput | object) => {
    const c = await prisma.customer.create({
      data: {
        phone: `+88017990010${String(++made).padStart(2, "0")}`,
        name: "Only asked",
        lastSeenAt: past(30),
        ...more,
      },
    });
    const l = await lead(past(30), "LOST", c.id);
    return { id: c.id, lead: l.id };
  };
  const note = (
    subjectType: "CUSTOMER" | "LEAD",
    subjectId: string,
    createdAt: Date,
  ) =>
    prisma.activity.create({
      data: { subjectType, subjectId, action: "note", detail: "x", createdAt },
    });
  const paper = { name: "Only asked", phone: customer.phone };
  const alone = await person({
    contacts: { create: { name: "Colleague", phone: "+8801799002222" } },
  });
  await note("CUSTOMER", alone.id, past(10));
  const missedCall = await person({ followUpAt: past(5) });
  const others = {
    "another lead": await person({}),
    "a quotation": await person({}),
    "an order": await person({}),
    "a delivery": await person({}),
    "an invoice": await person({}),
    "a repair": await person({}),
    "a warranty": await person({}),
    "seen lately": await person({ lastSeenAt: past(-1) }),
    "a call planned": await person({ followUpAt: dayDate(today) }),
    "a call not made yet": await person({ followUpAt: past(-20) }),
    "a note lately": await person({}),
    "a note on the lead lately": await person({}),
  };
  await lead(past(-100), "LOST", others["another lead"].id);
  await prisma.quotation.create({
    data: {
      ...paper,
      number: "TEST-QT-OTHER",
      publicToken: "test-old-other",
      customerId: others["a quotation"].id,
      subtotal: 100,
      total: 100,
      validUntil: dayDate(addDays(today, -700)),
    },
  });
  const give = (customerId: string) => ({ data: { customerId } });
  const [delivery, warranty] = await Promise.all([
    prisma.delivery.findFirstOrThrow(),
    prisma.warrantyCertificate.findFirstOrThrow(),
  ]);
  await prisma.order.update({
    where: { id: order.id },
    ...give(others["an order"].id),
  });
  await prisma.delivery.update({
    where: { id: delivery.id },
    ...give(others["a delivery"].id),
  });
  await prisma.invoice.update({
    where: { id: invoice.id },
    ...give(others["an invoice"].id),
  });
  await prisma.repairJob.update({
    where: { id: repair.id },
    ...give(others["a repair"].id),
  });
  await prisma.warrantyCertificate.update({
    where: { id: warranty.id },
    ...give(others["a warranty"].id),
  });
  await note("CUSTOMER", others["a note lately"].id, past(-10));
  await note("LEAD", others["a note on the lead lately"].lead, past(-300));
  // Added by hand, long ago, without ever asking for anything
  const byHand = await prisma.customer.create({
    data: { phone: "+8801799003333", name: "By hand", lastSeenAt: past(900) },
  });
  const asked = 2 + Object.keys(others).length;
  const customers = await prisma.customer.count();

  // The scheduler's own address: strangers and failed backups delete nothing
  const call = (secret: string) =>
    GET(
      new Request("http://localhost/api/cron/backup", {
        headers: { authorization: `Bearer ${secret}` },
      }),
    );
  process.env.CRON_SECRET = "only-in-this-test";
  is("A stranger is turned away", (await call("wrong")).status, 401);
  // Uploads are off in the tests, so this backup can't be stored
  is("A failed backup says so", (await call("only-in-this-test")).status, 500);
  is(
    "And deletes nothing",
    await Promise.all([prisma.quoteRequest.count(), prisma.customer.count()]),
    [total + asked + 1, customers],
  );

  is("Deleted", await deleteOldLeads(), {
    leads: before.due + gone.length + asked,
    customers: 2,
  });
  const there = (id: string) => prisma.customer.count({ where: { id } });
  is(
    "Only asked: gone",
    [await there(alone.id), await there(missedCall.id)],
    [0, 0],
  );
  is(
    "With their contact persons and history",
    await Promise.all([
      prisma.customerContact.count({ where: { customerId: alone.id } }),
      prisma.activity.count({
        where: { subjectId: { in: [alone.id, missedCall.id] } },
      }),
    ]),
    [0, 0],
  );
  for (const [why, c] of Object.entries(others))
    is(`Customer stays: ${why}`, await there(c.id), 1);
  is("Customer stays: added by hand", await there(byHand.id), 1);
  const ids = gone.map((l) => l.id);
  const about = { subjectId: { in: ids } };
  is(
    "Nothing of them is left",
    await Promise.all([
      prisma.quoteRequest.count({ where: { id: { in: ids } } }),
      prisma.quoteRequestItem.count({ where: { quoteRequestId: { in: ids } } }),
      prisma.activity.count({ where: about }),
      prisma.reminder.count({ where: about }),
    ]),
    [0, 0, 0, 0],
  );
  for (const [why, l] of Object.entries(kept))
    is(
      `Stays: ${why}`,
      await prisma.quoteRequest.count({ where: { id: l.id } }),
      1,
    );
  is(
    "The reminder ahead stays",
    await prisma.reminder.count({ where: { subjectId: later.id } }),
    1,
  );

  const after = await prisma.quotation.findUniqueOrThrow({
    where: { id: lapsed.id },
  });
  is("Its quotation stays, without the lead", after.quoteRequestId, null);
  const history = await prisma.activity.findMany({
    where: { subjectType: "CUSTOMER", subjectId: customer.id },
  });
  is("The customer stays, with a line for each", history.length, gone.length);
  check(
    "Which names the lead",
    history.some(
      (h) => h.detail === `Lead ${lost.reference} deleted after 2 years`,
    ),
    history,
  );
  is("Nothing left for the next night", await deleteOldLeads(), {
    leads: 0,
    customers: 0,
  });

  // Two years after that last note there's still nothing else: then they go too
  const muchLater = new Date();
  muchLater.setUTCFullYear(muchLater.getUTCFullYear() + 3);
  await deleteOldLeads(muchLater);
  const longGone = [
    "another lead",
    "seen lately",
    "a call planned",
    "a call not made yet",
    "a note lately",
    "a note on the lead lately",
  ] as const;
  is(
    "Three years on, those without papers go",
    await Promise.all(longGone.map((k) => there(others[k].id))),
    longGone.map(() => 0),
  );
  const papers = [
    "a quotation",
    "an order",
    "a delivery",
    "an invoice",
    "a repair",
    "a warranty",
  ] as const;
  is(
    "Those with papers never do",
    await Promise.all(papers.map((k) => there(others[k].id))),
    papers.map(() => 1),
  );
  is("Nor those added by hand", await there(byHand.id), 1);
});

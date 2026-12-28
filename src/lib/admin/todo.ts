// src/lib/admin/todo.ts
// The to-do list: everything waiting for someone, worked out from the documents each time.
// getTodo checks the session; collectTodo doesn't, because the morning email has none, so
// it must only be called from there.
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { caps, shownProduct } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import { formatMoney, purchaseDue } from "@/lib/purchases/money";
import { addDays, dayOf, dhakaToday, formatDay } from "@/lib/quotations/dates";
import { equipmentName } from "@/lib/repairs/repairs";
import { available, isLow } from "@/lib/stock/stock";
import {
  billReason,
  dueReason,
  FORGET_AFTER,
  type LaterItem,
  leadReason,
  quotationReason,
  type Reason,
  reminderReason,
  repairReason,
  SOON,
  type Todo,
  type TodoGroupKey,
  type TodoItem,
  todoGroups,
} from "@/lib/todo/todo";
import type { TodoKind } from "../../../generated/prisma/client";
import { startOfTomorrowDhaka } from "./dhaka";
import {
  greeting,
  invoiceMessage,
  leadMessage,
  orderMessage,
  quotationMessage,
  repairMessage,
} from "./format";
import { purchaseIsPayable } from "./labels";
import { openRepairs, repairLineSelect, toRepairLine } from "./repairs";
import { levelOf, stockLevels } from "./stock-levels";

const dateOf = (day: string) => new Date(`${day}T00:00:00Z`);

export const DEFAULT_REMINDER_DAYS = 4;

/** An item before it's known whether it's for today, for later, or not at all. */
type Draft = Omit<TodoItem, "reason" | "note" | "taka" | "image"> & {
  reason: Reason | null;
  taka?: number;
  image?: string | null;
};

export async function getTodo(): Promise<Todo> {
  const staff = await requireStaff();
  return collectTodo(staff.name);
}

/** @param sender who the WhatsApp messages say they're from; none for the email. */
export async function collectTodo(sender?: string): Promise<Todo> {
  await io();
  const today = dhakaToday();
  const tomorrow = startOfTomorrowDhaka();
  const [settings, reminders] = await Promise.all([
    prisma.siteSettings.findUnique({
      where: { id: 1 },
      select: { reminderDays: true },
    }),
    prisma.reminder.findMany({
      select: { kind: true, subjectId: true, remindAt: true, note: true },
    }),
  ]);
  const days = settings?.reminderDays ?? DEFAULT_REMINDER_DAYS;
  const reminderOf = new Map(
    reminders.map((r) => [
      `${r.kind}:${r.subjectId}`,
      { on: dayOf(r.remindAt), note: r.note },
    ]),
  );
  const reminded = (kind: TodoKind) =>
    reminders.filter((r) => r.kind === kind).map((r) => r.subjectId);
  const soon = dateOf(addDays(today, SOON));

  const [
    customers,
    orders,
    leads,
    quotations,
    invoices,
    purchases,
    levels,
    stocked,
    repairs,
  ] = await Promise.all([
    prisma.customer.findMany({
      where: { followUpAt: { not: null } },
      select: {
        id: true,
        name: true,
        company: true,
        phone: true,
        followUpAt: true,
        followUpNote: true,
      },
    }),
    prisma.order.findMany({
      where: { status: "PENDING" },
      select: {
        id: true,
        number: true,
        name: true,
        company: true,
        phone: true,
        total: true,
        createdAt: true,
      },
    }),
    prisma.quoteRequest.findMany({
      where: { status: { in: ["NEW", "CONTACTED"] } },
      select: {
        id: true,
        reference: true,
        status: true,
        name: true,
        company: true,
        phone: true,
        createdAt: true,
        assignedTo: { select: { name: true } },
        _count: { select: { quotations: true } },
      },
    }),
    prisma.quotation.findMany({
      where: {
        OR: [
          { status: "ACCEPTED", orderId: null },
          {
            status: "SENT",
            OR: [
              { validUntil: { gte: dateOf(addDays(today, -FORGET_AFTER)) } },
              { id: { in: reminded("QUOTATION") } },
            ],
          },
        ],
      },
      select: {
        id: true,
        number: true,
        status: true,
        name: true,
        company: true,
        phone: true,
        total: true,
        quoteDate: true,
        sentAt: true,
        acceptedAt: true,
        viewedAt: true,
        validUntil: true,
      },
    }),
    prisma.invoice.findMany({
      where: {
        status: { in: ["SENT", "PARTIALLY_PAID"] },
        OR: [{ dueDate: { lte: soon } }, { id: { in: reminded("INVOICE") } }],
      },
      select: {
        id: true,
        number: true,
        name: true,
        company: true,
        phone: true,
        status: true,
        total: true,
        credited: true,
        amountPaid: true,
        invoiceDate: true,
        dueDate: true,
      },
    }),
    prisma.purchase.findMany({
      where: {
        status: { in: ["ORDERED", "RECEIVED"] },
        amountPaid: { lt: prisma.purchase.fields.total },
        creditClosed: false,
      },
      select: {
        id: true,
        number: true,
        status: true,
        billNumber: true,
        billDate: true,
        receivedDate: true,
        orderDate: true,
        dueDate: true,
        currency: true,
        exchangeRate: true,
        total: true,
        credited: true,
        amountPaid: true,
        supplier: { select: { name: true, phone: true } },
      },
    }),
    stockLevels(),
    prisma.product.findMany({
      where: { reorderLevel: { not: null } },
      select: {
        id: true,
        name: true,
        model: true,
        reorderLevel: true,
        brand: { select: { name: true } },
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true },
        },
      },
    }),
    prisma.repairJob.findMany({ where: openRepairs, select: repairLineSelect }),
  ]);
  const contacted = await contactedDays(
    leads.filter((l) => l.status === "CONTACTED"),
  );

  const hello = (name: string) => greeting(name, sender);
  const say = (text: string) => (sender ? text : null);

  const drafts: Record<TodoKind, Draft[]> = {
    ORDER: orders.map((o) => ({
      kind: "ORDER",
      id: o.id,
      href: `/admin/orders/${o.id}`,
      title: o.company || o.name,
      detail: [o.number, o.company && o.name].filter(Boolean).join(" · "),
      reason: {
        text: `Placed ${formatDay(dhakaToday(o.createdAt))}`,
        tone: dhakaToday(o.createdAt) < today ? "red" : "amber",
        day: dhakaToday(o.createdAt),
      },
      amount: formatPrice(o.total),
      phone: o.phone,
      message: say(orderMessage({ ...o, status: "PENDING" }, sender)),
    })),
    LEAD: leads.map((l) => ({
      kind: "LEAD",
      id: l.id,
      href: `/admin/leads/${l.id}`,
      title: l.company || l.name,
      detail: [
        l.reference,
        l.company && l.name,
        l.assignedTo && `with ${l.assignedTo.name}`,
      ]
        .filter(Boolean)
        .join(" · "),
      reason: leadReason(
        {
          isNew: l.status === "NEW",
          since: contacted.get(l.id) ?? dhakaToday(l.createdAt),
          quoted: l._count.quotations > 0,
        },
        today,
        days,
      ),
      amount: null,
      phone: l.phone,
      message: say(leadMessage(l, sender)),
    })),
    QUOTATION: quotations.map((q) => {
      const accepted = q.status === "ACCEPTED";
      const since = accepted ? (q.acceptedAt ?? q.sentAt) : q.sentAt;
      return {
        kind: "QUOTATION",
        id: q.id,
        href: `/admin/quotations/${q.id}`,
        title: q.company || q.name,
        detail: [
          q.number,
          q.company && q.name,
          !accepted && (q.viewedAt ? "opened online" : null),
        ]
          .filter(Boolean)
          .join(" · "),
        reason: quotationReason(
          {
            accepted,
            since: since ? dhakaToday(since) : dayOf(q.quoteDate),
            validUntil: dayOf(q.validUntil),
          },
          today,
          days,
        ),
        amount: formatPrice(q.total),
        taka: q.total,
        phone: q.phone,
        message: say(quotationMessage(q, q.status, sender)),
      };
    }),
    INVOICE: invoices.map((i) => {
      const due = dayOf(i.dueDate);
      const left = i.total - i.credited - i.amountPaid;
      const owed = formatPrice(left);
      return {
        kind: "INVOICE",
        id: i.id,
        href: `/admin/invoices/${i.id}`,
        title: i.company || i.name,
        detail: [
          i.number,
          i.company && i.name,
          i.amountPaid > 0 && `${formatPrice(i.amountPaid)} paid`,
        ]
          .filter(Boolean)
          .join(" · "),
        reason: dueReason(due, today),
        amount: owed,
        taka: left,
        phone: i.phone,
        message: say(invoiceMessage(i, today, sender)),
      };
    }),
    BILL: purchases.filter(purchaseIsPayable).map((p) => ({
      kind: "BILL",
      id: p.id,
      href: `/admin/purchases/${p.id}`,
      title: p.supplier.name,
      detail: [p.number, p.billNumber && `bill ${p.billNumber}`]
        .filter(Boolean)
        .join(" · "),
      reason: billReason(
        {
          due: p.dueDate ? dayOf(p.dueDate) : null,
          since: dayOf(p.billDate ?? p.receivedDate ?? p.orderDate),
        },
        today,
      ),
      amount: formatMoney(purchaseDue(p), p.currency),
      taka: Math.round(purchaseDue(p) * Number(p.exchangeRate)),
      phone: p.supplier.phone,
      message: null,
    })),
    REPAIR: repairs.map(toRepairLine).map((r) => ({
      kind: "REPAIR",
      id: r.id,
      href: `/admin/repairs/${r.id}`,
      title: r.company || r.name,
      detail: [
        r.number,
        equipmentName(r),
        r.engineer && `with ${r.engineer.name}`,
      ]
        .filter(Boolean)
        .join(" · "),
      reason: repairReason(r, today, days),
      amount: null,
      phone: r.phone,
      message: say(repairMessage(r, sender)),
    })),
    STOCK: stocked
      .filter((p) => isLow(levelOf(levels, p.id), p.reorderLevel))
      .map((p) => {
        const level = levelOf(levels, p.id);
        const free = available(level);
        return {
          kind: "STOCK",
          id: p.id,
          href: `/admin/stock/${p.id}`,
          title: shownProduct(p),
          detail: [
            p.brand && caps(p.brand.name),
            p.model && `Model ${caps(p.model)}`,
            `reorder at ${p.reorderLevel}`,
            level.incoming > 0 && `${level.incoming} on order`,
          ]
            .filter(Boolean)
            .join(" · "),
          reason: {
            text: free > 0 ? `${free} left to sell` : "None left to sell",
            tone: free > 0 ? "amber" : "red",
            // Emptiest first
            day: String(Math.max(0, free)).padStart(10, "0"),
          },
          amount: null,
          image: p.images[0]?.url ?? null,
          phone: null,
          message: null,
        };
      }),
  };

  const later: LaterItem[] = [];
  const lists = new Map<TodoGroupKey, TodoItem[]>();
  for (const [kind, list] of Object.entries(drafts) as [TodoKind, Draft[]][]) {
    const now: TodoItem[] = [];
    for (const { reason, message, ...draft } of list) {
      const item = {
        ...draft,
        taka: draft.taka ?? null,
        image: draft.image ?? null,
      };
      const set = reminderOf.get(`${kind}:${item.id}`);
      if (set && set.on > today)
        later.push({ ...item, note: set.note, on: set.on });
      else {
        const why = reason ?? (set ? reminderReason(set.on, today) : null);
        if (why)
          now.push({ ...item, message, reason: why, note: set?.note ?? null });
      }
    }
    lists.set(kind, now);
  }
  const callBack: TodoItem[] = [];
  for (const c of customers) {
    if (!c.followUpAt) continue;
    const on = dhakaToday(c.followUpAt);
    const item = {
      kind: "CUSTOMER" as const,
      id: c.id,
      href: `/admin/customers/${c.id}`,
      title: c.company || c.name,
      detail: c.company ? c.name : "",
      note: c.followUpNote,
      amount: null,
      taka: null,
      image: null,
      phone: c.phone,
    };
    if (c.followUpAt >= tomorrow) later.push({ ...item, on });
    else
      callBack.push({
        ...item,
        reason: {
          text: on === today ? "Today" : `Since ${formatDay(on)}`,
          tone: on === today ? "amber" : "red",
          day: on,
        },
        message: say(hello(c.name)),
      });
  }
  lists.set("CUSTOMER", callBack);

  const groups = todoGroups.map(({ key }) => ({
    key,
    items: (lists.get(key) ?? []).sort(
      (a, b) =>
        a.reason.day.localeCompare(b.reason.day) ||
        a.title.localeCompare(b.title),
    ),
  }));
  return {
    today,
    days,
    groups,
    count: groups.reduce((n, g) => n + g.items.length, 0),
    later: later.sort(
      (a, b) => a.on.localeCompare(b.on) || a.title.localeCompare(b.title),
    ),
  };
}

/** The day each contacted lead last moved: its latest timeline entry, else its first day. */
async function contactedDays(leads: { id: string; createdAt: Date }[]) {
  if (!leads.length) return new Map<string, string>();
  const last = await prisma.activity.groupBy({
    by: ["subjectId"],
    where: { subjectType: "LEAD", subjectId: { in: leads.map((l) => l.id) } },
    _max: { createdAt: true },
  });
  const at = new Map(last.map((a) => [a.subjectId, a._max.createdAt]));
  return new Map(
    leads.map((l) => [l.id, dhakaToday(at.get(l.id) ?? l.createdAt)]),
  );
}

/** The reminder on one document, for its own page. */
export async function reminderFor(kind: TodoKind, subjectId: string) {
  await requireStaff();
  const r = await prisma.reminder.findUnique({
    where: { kind_subjectId: { kind, subjectId } },
    select: { remindAt: true, note: true, staff: { select: { name: true } } },
  });
  return r
    ? { on: dayOf(r.remindAt), note: r.note, by: r.staff?.name ?? null }
    : null;
}

export type ReminderValue = Awaited<ReturnType<typeof reminderFor>>;

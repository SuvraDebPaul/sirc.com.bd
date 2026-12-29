// src/components/admin/sales/order-list.tsx
// The cards and lines of the sales orders page. They only draw what they're given.

import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import {
  FigureAlert,
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineContact,
  LineStep,
  ListLine,
} from "@/components/admin/shared/lists/list-line";
import { LineReminder } from "@/components/admin/todo/line-reminder";
import type { getOrderFigures, listOrders } from "@/lib/admin/sales/orders";
import { formatAgo, formatDateTime } from "@/lib/admin/shared/format";
import { orderStatusName, statusTone } from "@/lib/admin/shared/labels";
import { orderMessage } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { shownItem } from "@/lib/catalog/naming";
import { dhakaToday, formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import { daysBetween, invoiceDue } from "@/lib/invoices/terms";
import { plural } from "@/lib/todo/todo";

export function OrderFigures({
  f,
  status,
  billing,
  today,
}: {
  f: Awaited<ReturnType<typeof getOrderFigures>>;
  /** What the list is showing. */
  status?: string;
  billing?: string;
  today: string;
}) {
  // Money for admins, a count for everyone else
  const figure = (s: { count: number; taka: number | null }) =>
    s.taka === null ? s.count : formatPrice(s.taka);
  const note = (s: { count: number; taka: number | null }) =>
    s.taka === null ? null : <span>{plural(s.count, "order")}</span>;
  const waited = f.oldest ? daysBetween(f.oldest, today) : 0;
  return (
    <FigureRow>
      <SplitCard
        label="Orders in hand"
        count={f.pending.count + f.confirmed.count + f.shipped}
        what={`${f.thisMonth} came in this month`}
        parts={[
          { n: f.pending.count, text: "to confirm", colour: "bg-[#f47230]" },
          { n: f.confirmed.count, text: "to deliver", colour: "bg-white/55" },
          { n: f.shipped, text: "on the way", colour: "bg-white/25" },
        ]}
      />
      <FigureLink
        href="/admin/orders?status=PENDING"
        current={status === "PENDING"}
        label="To confirm"
        value={figure(f.pending)}
        empty={!f.pending.count}
      >
        {f.pending.count ? (
          <>
            {note(f.pending)}
            {waited ? (
              <FigureAlert>Oldest waits {plural(waited, "day")}</FigureAlert>
            ) : (
              <span>All from today</span>
            )}
          </>
        ) : (
          "All confirmed"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/orders?status=CONFIRMED"
        current={status === "CONFIRMED"}
        label="To deliver"
        value={figure(f.confirmed)}
        empty={!f.confirmed.count}
      >
        {f.confirmed.count
          ? (note(f.confirmed) ?? "Confirmed, not sent out yet")
          : "Nothing waiting"}
      </FigureLink>
      <FigureLink
        href="/admin/orders?status=DELIVERED&billing=none"
        current={status === "DELIVERED" && billing === "none"}
        label="Delivered, not invoiced"
        value={figure(f.unbilled)}
        empty={!f.unbilled.count}
      >
        {f.unbilled.count ? (
          <>
            {note(f.unbilled)}
            <FigureAlert>Needs an invoice</FigureAlert>
          </>
        ) : (
          "All invoiced"
        )}
      </FigureLink>
    </FigureRow>
  );
}

type Order = Awaited<ReturnType<typeof listOrders>>["rows"][number];

/** How far the order is billed, in a word or two; null when there's nothing to say. */
function billed(o: Order) {
  if (o.status === "CANCELLED") return null;
  if (!o.invoices.length) return o.status === "PENDING" ? null : "not invoiced";
  const due = o.invoices.reduce((n, i) => n + invoiceDue(i), 0);
  if (o.invoices.some((i) => i.status === "DRAFT")) return "invoice in draft";
  return due > 0 ? "payment due" : "paid";
}

/** What moves the order on: confirm it, deliver it, invoice it, collect the money. */
function step(o: Order) {
  const href = `/admin/orders/${o.id}`;
  if (o.status === "PENDING")
    return { href: `${href}#status`, label: "Confirm order" };
  if (o.status !== "CANCELLED") {
    const ordered = o.items.reduce((n, i) => n + i.quantity, 0);
    const onChallans = o.deliveries.reduce(
      (n, d) => n + d.items.reduce((m, i) => m + i.quantity, 0),
      0,
    );
    const under = o.deliveries.find((d) => d.status !== "DELIVERED");
    if (o.status !== "DELIVERED" && under)
      return { href: `/admin/deliveries/${under.id}`, label: "Open challan" };
    if (o.status === "CONFIRMED" && onChallans < ordered)
      return {
        href: `/admin/deliveries/new?order=${o.id}`,
        label: "Make challan",
      };
    if (!o.invoices.length)
      return {
        href: `/admin/invoices/new?order=${o.id}`,
        label: "Make invoice",
      };
    const draft = o.invoices.find((i) => i.status === "DRAFT");
    if (draft)
      return { href: `/admin/invoices/${draft.id}`, label: "Open invoice" };
    const due = o.invoices.find((i) => invoiceDue(i) > 0);
    if (due)
      return {
        href: `/admin/payments/new?invoice=${due.id}`,
        label: "Record payment",
      };
  }
  return { href, label: "Open order" };
}

export function OrderLines({
  rows,
  today,
  now,
  sender,
}: {
  rows: Order[];
  today: string;
  now: number;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(o) => dhakaToday(o.createdAt)} today={today}>
      {(o) => {
        const title = o.company || o.name;
        const pending = o.status === "PENDING";
        const waited = daysBetween(dhakaToday(o.createdAt), today);
        const more = o.items.length - 2;
        const po = o.quotation?.customerPo;
        return (
          <ListLine
            key={o.id}
            href={`/admin/orders/${o.id}`}
            title={title}
            label={
              !pending
                ? orderStatusName[o.status]
                : waited
                  ? `Not confirmed for ${plural(waited, "day")}`
                  : "New today, to confirm"
            }
            tone={pending && waited ? "red" : statusTone[o.status]}
            detail={[
              o.number,
              o.company && o.name,
              formatPhone(o.phone),
              o.district,
              !o.quotation ? "Website" : po ? `PO ${po.number}` : "without PO",
              billed(o),
            ]
              .filter(Boolean)
              .join(" · ")}
            about={
              o.items
                .slice(0, 2)
                .map((i) => `${i.quantity} × ${shownItem(i)}`)
                .join(", ") + (more > 0 ? ` and ${more} more` : "")
            }
            note={
              pending && o.reminder
                ? `Reminder for ${formatDay(o.reminder.remindAt)}${o.reminder.note ? `: ${o.reminder.note}` : ""}`
                : null
            }
            amount={formatPrice(o.total)}
            when={
              <time
                dateTime={o.createdAt.toISOString()}
                title={formatDateTime(o.createdAt)}
              >
                {formatAgo(o.createdAt, now)}
              </time>
            }
          >
            <LineStep {...step(o)} title={`${o.number}, ${title}`} />
            <LineContact
              phone={o.phone}
              message={orderMessage(o, sender)}
              title={title}
            />
            <LineReminder
              show={Boolean(pending)}
              kind="ORDER"
              id={o.id}
              title={title}
              reminder={o.reminder}
              today={today}
            />
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

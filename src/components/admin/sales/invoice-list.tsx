// src/components/admin/sales/invoice-list.tsx
// The cards and lines of the invoices page. They only draw what they're given.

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
import type {
  getInvoiceFigures,
  listInvoices,
} from "@/lib/admin/sales/invoices";
import { invoiceStatusName, statusTone } from "@/lib/admin/shared/labels";
import { invoiceMessage } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { shownLine } from "@/lib/catalog/naming";
import { dayOf, formatDay } from "@/lib/dates";
import { qtyShort } from "@/lib/documents/text";
import { formatPhone } from "@/lib/forms/phone";
import { daysBetween, invoiceDue } from "@/lib/invoices/terms";
import { dueReason, plural } from "@/lib/todo/todo";

export function InvoiceFigures({
  f,
  status,
  due,
  today,
}: {
  f: Awaited<ReturnType<typeof getInvoiceFigures>>;
  /** What the list is showing. */
  status?: string;
  due?: string;
  today: string;
}) {
  // Money for admins, a count for everyone else
  const figure = (s: { count: number; taka: number | null }) =>
    s.taka === null ? s.count : formatPrice(s.taka);
  const note = (s: { count: number; taka: number | null }) =>
    s.taka === null ? null : <span>{plural(s.count, "invoice")}</span>;
  return (
    <FigureRow>
      <SplitCard
        label="Invoices to collect"
        count={f.open.count}
        what={
          f.open.taka === null
            ? `${f.thisMonth} made this month`
            : `${formatPrice(f.open.taka)} in all`
        }
        parts={[
          { n: f.overdue.count, text: "overdue", colour: "bg-[#f47230]" },
          { n: f.due30.count, text: "due in 30 days", colour: "bg-white/55" },
          { n: f.later, text: "later", colour: "bg-white/25" },
        ]}
      />
      <FigureLink
        href="/admin/invoices?status=OVERDUE"
        current={status === "OVERDUE"}
        label="Overdue"
        value={figure(f.overdue)}
        empty={!f.overdue.count}
      >
        {f.oldest ? (
          <>
            {note(f.overdue)}
            <FigureAlert>
              Oldest {plural(daysBetween(f.oldest, today), "day")} late
            </FigureAlert>
          </>
        ) : (
          "Nobody is late"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/invoices?due=30"
        current={due === "30" && !status}
        label="Due in 30 days"
        value={figure(f.due30)}
        empty={!f.due30.count}
      >
        {f.due30.count ? (
          <>
            {note(f.due30)}
            {f.dueToday ? (
              <FigureAlert>{f.dueToday} due today</FigureAlert>
            ) : f.due30.taka === null ? (
              "Sent, not paid yet"
            ) : null}
          </>
        ) : (
          "Nothing coming up"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/invoices?status=DRAFT"
        current={status === "DRAFT"}
        label="Drafts to send"
        value={figure(f.draft)}
        empty={!f.draft.count}
      >
        {f.draft.count
          ? (note(f.draft) ?? "The customer hasn't seen them")
          : "All sent"}
      </FigureLink>
    </FigureRow>
  );
}

type Invoice = Awaited<ReturnType<typeof listInvoices>>["rows"][number];

function step(i: Invoice, open: boolean) {
  const href = `/admin/invoices/${i.id}`;
  if (i.status === "DRAFT")
    return { href: `${href}#send`, label: "Check and send" };
  if (open)
    return {
      href: `/admin/payments/new?invoice=${i.id}`,
      label: "Record payment",
    };
  return { href, label: "Open invoice" };
}

export function InvoiceLines({
  rows,
  today,
  sender,
}: {
  rows: Invoice[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(i) => dayOf(i.invoiceDate)} today={today}>
      {(i) => {
        const title = i.company || i.name;
        const open = i.status === "SENT" || i.status === "PARTIALLY_PAID";
        const reason = open ? dueReason(dayOf(i.dueDate), today) : null;
        const credited = i.status === "PAID" && i.credited >= i.total;
        const left = invoiceDue(i);
        const more = i._count.items - i.items.length;
        return (
          <ListLine
            key={i.id}
            href={`/admin/invoices/${i.id}`}
            title={title}
            label={
              reason?.text ??
              (credited ? "Credited" : invoiceStatusName[i.status])
            }
            tone={reason?.tone ?? (credited ? "gray" : statusTone[i.status])}
            detail={[
              i.number,
              i.company && i.name,
              formatPhone(i.phone),
              i.orderNumber && `for ${i.orderNumber}`,
              open && `due ${formatDay(i.dueDate)}`,
              open &&
                i.amountPaid > 0 &&
                `${formatPrice(i.amountPaid)} of ${formatPrice(i.total)} paid`,
              open && i.credited > 0 && `${formatPrice(i.credited)} credited`,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={
              i.items
                .map((l) => `${qtyShort(l.quantity)} × ${shownLine(l).name}`)
                .join(", ") + (more > 0 ? ` and ${more} more` : "")
            }
            note={
              open && i.reminder
                ? `Reminder for ${formatDay(i.reminder.remindAt)}${i.reminder.note ? `: ${i.reminder.note}` : ""}`
                : null
            }
            // What's still to come in; once that's nothing, what it was for
            amount={formatPrice(open ? left : i.total)}
            when={formatDay(i.invoiceDate)}
          >
            <LineStep {...step(i, open)} title={`${i.number}, ${title}`} />
            <LineContact
              phone={i.phone}
              message={
                i.status === "DRAFT" ? null : invoiceMessage(i, today, sender)
              }
              title={title}
            />
            <LineReminder
              show={Boolean(open)}
              kind="INVOICE"
              id={i.id}
              title={title}
              reminder={i.reminder}
              today={today}
            />
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

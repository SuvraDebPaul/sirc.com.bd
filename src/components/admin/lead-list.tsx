// src/components/admin/lead-list.tsx
// The cards and lines of the leads page. They only draw what they're given.

import {
  formatAgo,
  formatDateTime,
  formatPhone,
  leadMessage,
} from "@/lib/admin/format";
import { leadSourceName, leadStatusName, statusTone } from "@/lib/admin/labels";
import {
  type getLeadFigures,
  LEAD_RESULT_DAYS,
  type listLeads,
} from "@/lib/admin/queries";
import { formatPrice } from "@/lib/catalog/format";
import { shownItem } from "@/lib/catalog/naming";
import { daysBetween } from "@/lib/invoices/terms";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import { leadReason, plural } from "@/lib/todo/todo";
import { DayGroups } from "./day-groups";
import { FigureAlert, FigureLink, FigureRow, SplitCard } from "./figure-cards";
import {
  LineContact,
  LineGap,
  LineStep,
  ListLine,
  lineAction,
} from "./list-line";
import { RemindLater } from "./todo-forms";

export function LeadFigures({
  f,
  status,
  today,
}: {
  f: Awaited<ReturnType<typeof getLeadFigures>>;
  /** The status the list is showing. */
  status?: string;
  today: string;
}) {
  const waited = f.oldest ? daysBetween(f.oldest, today) : 0;
  const rate = f.decided ? Math.round((f.won / f.decided) * 100) : null;
  return (
    <FigureRow>
      <SplitCard
        label="Open leads"
        count={f.fresh + f.contacted + f.quoted}
        what={`${f.thisMonth} came in this month`}
        parts={[
          { n: f.fresh, text: "new", colour: "bg-[#f47230]" },
          { n: f.contacted, text: "contacted", colour: "bg-white/55" },
          { n: f.quoted, text: "quoted", colour: "bg-white/25" },
        ]}
      />
      <FigureLink
        href="/admin/leads?status=NEW"
        current={status === "NEW"}
        label="To answer"
        value={f.fresh}
        empty={!f.fresh}
      >
        {!f.fresh ? (
          "All answered"
        ) : waited ? (
          <FigureAlert>Oldest waits {plural(waited, "day")}</FigureAlert>
        ) : (
          "All from today"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/leads?status=QUOTED"
        current={status === "QUOTED"}
        label="Quoted, waiting for an answer"
        value={f.quotedTaka === null ? f.quoted : formatPrice(f.quotedTaka)}
        empty={!f.quoted}
      >
        {f.quotedTaka === null
          ? "With a quotation sent"
          : plural(f.quoted, "lead")}
      </FigureLink>
      <FigureLink
        href="/admin/leads?status=WON"
        current={status === "WON"}
        label="Turned into orders"
        value={rate === null ? "–" : `${rate}%`}
        empty={rate === null}
      >
        {rate === null
          ? `None decided in ${LEAD_RESULT_DAYS} days`
          : `${f.won} won, ${f.decided - f.won} lost in ${LEAD_RESULT_DAYS} days`}
      </FigureLink>
    </FigureRow>
  );
}

type Lead = Awaited<ReturnType<typeof listLeads>>["rows"][number];

/** Newest first, under the time they came in. */
export function LeadLines({
  leads,
  today,
  now,
  sender,
}: {
  leads: Lead[];
  today: string;
  now: number;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={leads} day={(l) => dhakaToday(l.createdAt)} today={today}>
      {(l) => (
        <LeadLine key={l.id} lead={l} today={today} now={now} sender={sender} />
      )}
    </DayGroups>
  );
}

function step(l: Lead) {
  const [q] = l.quotations;
  if (q?.orderId)
    return { href: `/admin/orders/${q.orderId}`, label: "Open order" };
  if (q) return { href: `/admin/quotations/${q.id}`, label: "Open quotation" };
  return l.status === "NEW" || l.status === "CONTACTED"
    ? { href: `/admin/quotations/new?lead=${l.id}`, label: "Make quotation" }
    : { href: `/admin/leads/${l.id}`, label: "Open lead" };
}

function LeadLine({
  lead: l,
  today,
  now,
  sender,
}: {
  lead: Lead;
  today: string;
  now: number;
  sender: string;
}) {
  const title = l.company || l.name;
  const waiting =
    l.status === "NEW"
      ? leadReason(
          { isNew: true, since: dhakaToday(l.createdAt), quoted: false },
          today,
          0,
        )
      : null;
  const more = l._count.items - l.items.length;
  const open = l.status === "NEW" || l.status === "CONTACTED";
  return (
    <ListLine
      href={`/admin/leads/${l.id}`}
      title={title}
      label={waiting?.text ?? leadStatusName[l.status]}
      tone={waiting?.tone ?? statusTone[l.status]}
      detail={[
        l.reference,
        l.company && l.name,
        formatPhone(l.phone),
        leadSourceName[l.source],
        l.assignedTo && `with ${l.assignedTo.name}`,
      ]
        .filter(Boolean)
        .join(" · ")}
      about={
        l.items.length
          ? l.items.map((i) => `${i.quantity} × ${shownItem(i)}`).join(", ") +
            (more > 0 ? ` and ${more} more` : "")
          : (l.topic.service ?? l.topic.category ?? "General enquiry")
      }
      note={
        open && l.reminder
          ? `Reminder for ${formatDay(l.reminder.remindAt)}${l.reminder.note ? `: ${l.reminder.note}` : ""}`
          : null
      }
      amount={l.quotations[0] ? formatPrice(l.quotations[0].total) : null}
      when={
        <time
          dateTime={l.createdAt.toISOString()}
          title={formatDateTime(l.createdAt)}
        >
          {formatAgo(l.createdAt, now)}
        </time>
      }
    >
      <LineStep {...step(l)} title={title} />
      <LineContact
        phone={l.phone}
        message={leadMessage(l, sender)}
        title={title}
      />
      {open ? (
        <RemindLater
          kind="LEAD"
          id={l.id}
          title={title}
          note={l.reminder?.note ?? null}
          today={today}
          className={lineAction}
        />
      ) : (
        <LineGap />
      )}
    </ListLine>
  );
}

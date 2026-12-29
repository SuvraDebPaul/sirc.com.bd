// src/components/admin/sales/quotation-list.tsx
// The cards and lines of the quotations page. They only draw what they're given.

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
import {
  type getQuotationFigures,
  type listQuotations,
  QUOTATION_RESULT_DAYS,
} from "@/lib/admin/sales/quotations";
import {
  quotationStage,
  quotationStageName,
  quotationStageTone,
} from "@/lib/admin/shared/labels";
import { quotationMessage } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { shownLine } from "@/lib/catalog/naming";
import { dayOf, dhakaToday, formatDay } from "@/lib/dates";
import { qtyShort } from "@/lib/documents/text";
import { formatPhone } from "@/lib/forms/phone";
import { plural, quotationReason, SOON } from "@/lib/todo/todo";

export function QuotationFigures({
  f,
  status,
}: {
  f: Awaited<ReturnType<typeof getQuotationFigures>>;
  /** The status the list is showing. */
  status?: string;
}) {
  // Money for admins, a count for everyone else
  const figure = (s: { count: number; taka: number | null }) =>
    s.taka === null ? s.count : formatPrice(s.taka);
  const note = (s: { count: number; taka: number | null }) =>
    s.taka === null ? null : <span>{plural(s.count, "quotation")}</span>;
  return (
    <FigureRow>
      <SplitCard
        label="Open quotations"
        count={f.draft + f.waiting.count + f.accepted.count}
        what={`${f.thisMonth} made this month`}
        parts={[
          { n: f.accepted.count, text: "accepted", colour: "bg-[#f47230]" },
          { n: f.waiting.count, text: "sent", colour: "bg-white/55" },
          { n: f.draft, text: "draft", colour: "bg-white/25" },
        ]}
      />
      <FigureLink
        href="/admin/quotations?status=SENT"
        current={status === "SENT"}
        label="Waiting for an answer"
        value={figure(f.waiting)}
        empty={!f.waiting.count}
      >
        {f.waiting.count ? (
          <>
            {note(f.waiting)}
            {f.expiring ? (
              <FigureAlert>
                {f.expiring} {f.expiring === 1 ? "expires" : "expire"} within{" "}
                {SOON} days
              </FigureAlert>
            ) : f.waiting.taka === null ? (
              "Still valid"
            ) : null}
          </>
        ) : (
          "Nothing sent out"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/quotations?status=ACCEPTED"
        current={status === "ACCEPTED"}
        label="Accepted, no order yet"
        value={figure(f.accepted)}
        empty={!f.accepted.count}
      >
        {f.accepted.count ? (
          <>
            {note(f.accepted)}
            <FigureAlert>Needs the PO</FigureAlert>
          </>
        ) : (
          "All turned into orders"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/quotations?status=ORDERED"
        current={status === "ORDERED"}
        label="Customers said yes"
        value={f.rate === null ? "–" : `${Math.round(f.rate)}%`}
        empty={f.rate === null}
      >
        {f.rate === null
          ? `No answers in ${QUOTATION_RESULT_DAYS} days`
          : `${f.won} yes, ${f.lost} no in ${QUOTATION_RESULT_DAYS} days`}
      </FigureLink>
    </FigureRow>
  );
}

type Quotation = Awaited<ReturnType<typeof listQuotations>>["rows"][number];

function step(q: Quotation, stage: ReturnType<typeof quotationStage>) {
  const href = `/admin/quotations/${q.id}`;
  if (q.orderId)
    return { href: `/admin/orders/${q.orderId}`, label: "Open order" };
  if (stage === "DRAFT") return { href, label: "Check and send" };
  if (stage === "ACCEPTED")
    return { href: `${href}#convert`, label: "Receive PO" };
  const [invoice] = q.invoices;
  if (stage === "INVOICED" && invoice)
    return { href: `/admin/invoices/${invoice.id}`, label: "Open invoice" };
  return { href, label: "Open quotation" };
}

export function QuotationLines({
  rows,
  today,
  days,
  sender,
}: {
  rows: Quotation[];
  today: string;
  /** Days without an answer before a quotation needs chasing (Settings). */
  days: number;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(q) => dayOf(q.quoteDate)} today={today}>
      {(q) => {
        const title = q.company || q.name;
        const stage = quotationStage(q);
        const accepted = stage === "ACCEPTED";
        const out = stage === "SENT" || stage === "EXPIRED";
        const since = accepted ? (q.acceptedAt ?? q.sentAt) : q.sentAt;
        const reason =
          out || accepted
            ? quotationReason(
                {
                  accepted,
                  since: since ? dhakaToday(since) : dayOf(q.quoteDate),
                  validUntil: dayOf(q.validUntil),
                },
                today,
                days,
              )
            : null;
        const more = q._count.items - q.items.length;
        return (
          <ListLine
            key={q.id}
            href={`/admin/quotations/${q.id}`}
            title={title}
            label={reason?.text ?? quotationStageName[stage]}
            tone={reason?.tone ?? quotationStageTone[stage]}
            detail={[
              q.number,
              q.company && q.name,
              formatPhone(q.phone),
              stage === "SENT" && `valid until ${formatDay(q.validUntil)}`,
              out && (q.viewedAt ? "opened online" : "not opened yet"),
              q.createdBy && `by ${q.createdBy.name}`,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={
              q.items
                .map((i) =>
                  i.quantity
                    ? `${qtyShort(i.quantity)} × ${shownLine(i).name}`
                    : shownLine(i).name,
                )
                .join(", ") + (more > 0 ? ` and ${more} more` : "")
            }
            note={
              (out || accepted) && q.reminder
                ? `Reminder for ${formatDay(q.reminder.remindAt)}${q.reminder.note ? `: ${q.reminder.note}` : ""}`
                : null
            }
            amount={formatPrice(q.total)}
            when={formatDay(q.quoteDate)}
          >
            <LineStep {...step(q, stage)} title={`${q.number}, ${title}`} />
            <LineContact
              phone={q.phone}
              message={
                stage === "DRAFT" ? null : quotationMessage(q, stage, sender)
              }
              title={title}
            />
            <LineReminder
              show={Boolean(out || accepted)}
              kind="QUOTATION"
              id={q.id}
              title={title}
              reminder={q.reminder}
              today={today}
            />
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

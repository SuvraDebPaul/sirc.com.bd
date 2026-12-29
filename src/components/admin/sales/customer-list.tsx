// src/components/admin/sales/customer-list.tsx
// The cards and lines of the customers page. They only draw what they're given.

import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import {
  FigureAlert,
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineContact,
  LineGroup,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import { RemindLater } from "@/components/admin/todo/todo-forms";
import {
  type CustomerShow,
  type getCustomerFigures,
  type listCustomers,
  QUIET_DAYS,
} from "@/lib/admin/sales/customers";
import { formatAgo, formatDateTime } from "@/lib/admin/shared/format";
import { customerState } from "@/lib/admin/shared/labels";
import { customerMessage } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { dhakaToday, formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import { plural } from "@/lib/todo/todo";

export function CustomerFigures({
  f,
  view,
  show,
}: {
  f: Awaited<ReturnType<typeof getCustomerFigures>>;
  /** What the list is showing. */
  view?: string;
  show?: CustomerShow;
}) {
  return (
    <FigureRow>
      <SplitCard
        label="Customers"
        count={f.all}
        what={`${f.fresh} new this month`}
        parts={[
          { n: f.ordered, text: "have ordered", colour: "bg-white/55" },
          {
            n: f.all - f.ordered,
            text: "not yet",
            colour: "bg-[#f47230]",
          },
        ]}
      />
      <FigureLink
        href="/admin/customers?status=due"
        current={view === "due" && !show}
        label="To follow up today"
        value={f.due}
        empty={!f.due}
      >
        {f.late ? (
          <FigureAlert>{f.late} from earlier days</FigureAlert>
        ) : f.due ? (
          "All planned for today"
        ) : (
          "Nobody to call back"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/customers?show=owing"
        current={show === "owing" && !view}
        label="They owe you"
        value={
          f.owing.taka === null ? f.owing.count : formatPrice(f.owing.taka)
        }
        empty={!f.owing.count}
      >
        {f.owing.count ? (
          <>
            {f.owing.taka === null ? null : (
              <span>{plural(f.owing.count, "customer")}</span>
            )}
            {f.overdue ? (
              <FigureAlert>{f.overdue} overdue</FigureAlert>
            ) : (
              <span>None overdue</span>
            )}
          </>
        ) : (
          "Nobody owes anything"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/customers?show=quiet"
        current={show === "quiet" && !view}
        label="Gone quiet"
        value={f.quiet}
        empty={!f.quiet}
      >
        {f.quiet
          ? `Ordered before, nothing in ${QUIET_DAYS} days`
          : `Every buyer was in touch within ${QUIET_DAYS} days`}
      </FigureLink>
    </FigureRow>
  );
}

type Customer = Awaited<ReturnType<typeof listCustomers>>["rows"][number];

type Look = {
  today: string;
  now: number;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
};

/** By follow-up day when that's what is listed, else by when they were last in touch. */
export function CustomerLines({
  rows,
  view,
  ...look
}: Look & { rows: Customer[]; view?: string }) {
  const line = (c: Customer) => <CustomerLine key={c.id} c={c} {...look} />;
  if (!view)
    return (
      <DayGroups
        rows={rows}
        day={(c) => dhakaToday(c.lastSeenAt)}
        today={look.today}
      >
        {line}
      </DayGroups>
    );
  const groups = [
    {
      title: "From earlier days",
      dot: "bg-red-500",
      rows: rows.filter((c) => c.followUp && c.followUp < look.today),
    },
    {
      title: "Today",
      dot: "bg-amber-400",
      rows: rows.filter((c) => c.followUp === look.today),
    },
    {
      title: "Later",
      dot: "bg-foreground/25",
      rows: rows.filter((c) => c.followUp && c.followUp > look.today),
    },
  ];
  return (
    <div className="@container border-t border-border/60">
      {groups.map((g) =>
        g.rows.length ? (
          <LineGroup key={g.title} title={g.title} dot={g.dot}>
            {g.rows.map(line)}
          </LineGroup>
        ) : null,
      )}
    </div>
  );
}

function step(c: Customer, today: string) {
  if (c.followUp && c.followUp <= today)
    return { href: `/admin/customers/${c.id}#follow-up`, label: "Follow up" };
  if (c.due > 0)
    return {
      href: `/admin/payments/new?customer=${c.id}`,
      label: "Record payment",
    };
  if (!c.orderCount && !c.quotationCount)
    return {
      href: `/admin/quotations/new?customer=${c.id}`,
      label: "Make quotation",
    };
  return { href: `/admin/customers/${c.id}`, label: "Open customer" };
}

function CustomerLine({ c, today, now, sender }: Look & { c: Customer }) {
  const title = c.company || c.name;
  return (
    <ListLine
      href={`/admin/customers/${c.id}`}
      title={title}
      {...customerState(c)}
      detail={[
        c.company && c.name,
        formatPhone(c.phone),
        c.city,
        c.quotationCount && plural(c.quotationCount, "quotation"),
        `last in touch ${formatAgo(c.lastSeenAt, now)}`,
      ]
        .filter(Boolean)
        .join(" · ")}
      about={
        c.last
          ? `${c.last.ordered ? "Last ordered" : "Asked about"} ${c.last.what}`
          : null
      }
      note={
        c.followUp
          ? `Follow up ${
              c.followUp === today
                ? "today"
                : `${c.followUp < today ? "was due" : "on"} ${formatDay(c.followUp)}`
            }${c.followUpNote ? `: ${c.followUpNote}` : ""}`
          : null
      }
      amount={c.spent ? formatPrice(c.spent) : null}
      when={
        c.orderCount ? (
          <span title={`Last in touch ${formatDateTime(c.lastSeenAt)}`}>
            {c.spent ? "bought, " : ""}
            {plural(c.orderCount, "order")}
          </span>
        ) : null
      }
    >
      <LineStep {...step(c, today)} title={title} />
      <LineContact
        phone={c.phone}
        message={customerMessage(c, sender)}
        title={title}
      />
      <RemindLater
        kind="CUSTOMER"
        id={c.id}
        title={title}
        note={c.followUpNote}
        today={today}
        className={lineAction}
      />
    </ListLine>
  );
}

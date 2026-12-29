// src/components/admin/sales/delivery-list.tsx
// The cards and lines of the deliveries page. They only draw what they're given.

import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import {
  FigureAlert,
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineContact,
  LineGap,
  LineGroup,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import { ListCard } from "@/components/admin/shared/lists/list-page";
import { PdfIcon } from "@/components/admin/shared/pdf-icon";
import type {
  getDeliveryFigures,
  listDeliveries,
} from "@/lib/admin/sales/deliveries";
import { formatAgo } from "@/lib/admin/shared/format";
import { deliveryStatusName, statusTone } from "@/lib/admin/shared/labels";
import { deliveryMessage, orderMessage } from "@/lib/admin/shared/messages";
import { shownLine } from "@/lib/catalog/naming";
import { dayOf, dhakaToday, formatDay } from "@/lib/dates";
import { qtyShort } from "@/lib/documents/text";
import { formatPhone } from "@/lib/forms/phone";
import { daysBetween } from "@/lib/invoices/terms";
import { plural, SOON } from "@/lib/todo/todo";

type Figures = Awaited<ReturnType<typeof getDeliveryFigures>>;

export function DeliveryFigures({
  f,
  status,
  today,
}: {
  f: Figures;
  /** The status the list is showing. */
  status?: string;
  today: string;
}) {
  const [oldest] = f.waiting;
  const waited = oldest ? daysBetween(dhakaToday(oldest.createdAt), today) : 0;
  const out = f.oldestOut ? daysBetween(f.oldestOut, today) : 0;
  const units = f.waiting.reduce((n, o) => n + o.remaining, 0);
  return (
    <FigureRow>
      <SplitCard
        label="Deliveries to finish"
        count={f.waiting.length + f.draft + f.out}
        what={`${f.thisMonth} delivered this month`}
        parts={[
          { n: f.waiting.length, text: "to pack", colour: "bg-[#f47230]" },
          { n: f.draft, text: "to dispatch", colour: "bg-white/55" },
          { n: f.out, text: "on the way", colour: "bg-white/25" },
        ]}
      />
      <FigureLink
        href="/admin/deliveries#waiting"
        label="Orders to pack"
        value={f.waiting.length}
        empty={!f.waiting.length}
      >
        {f.waiting.length ? (
          <>
            <span>{plural(units, "unit")}</span>
            {waited ? (
              <FigureAlert>Oldest waits {plural(waited, "day")}</FigureAlert>
            ) : null}
          </>
        ) : (
          "Every order has its challan"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/deliveries?status=DRAFT"
        current={status === "DRAFT"}
        label="Ready to dispatch"
        value={f.draft}
        empty={!f.draft}
      >
        {!f.draft ? (
          "No challans waiting"
        ) : f.draftLate ? (
          <FigureAlert>{f.draftLate} past the challan date</FigureAlert>
        ) : (
          "Challan made, goods not out yet"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/deliveries?status=DISPATCHED"
        current={status === "DISPATCHED"}
        label="On the way"
        value={f.out}
        empty={!f.out}
      >
        {!f.out ? (
          "Nothing on the road"
        ) : out > SOON ? (
          <FigureAlert>Longest out {plural(out, "day")}</FigureAlert>
        ) : (
          "Not confirmed as received yet"
        )}
      </FigureLink>
    </FigureRow>
  );
}

/** The longest-waiting orders shown before the list. */
const WAITING_SHOWN = 5;

/** Sales orders with goods still to go out, above the challans. */
export function WaitingOrders({
  orders,
  today,
  now,
  sender,
}: {
  orders: Figures["waiting"];
  today: string;
  now: number;
  sender: string;
}) {
  if (!orders.length) return null;
  const more = orders.length - WAITING_SHOWN;
  return (
    <section
      id="waiting"
      aria-label="Orders to pack"
      className="mb-5 scroll-mt-24"
    >
      <ListCard>
        <div className="@container">
          <LineGroup
            title="Orders to pack"
            count={orders.length}
            dot="bg-[#f47230]"
          >
            {orders.slice(0, WAITING_SHOWN).map((o) => {
              const title = o.company || o.name;
              const waited = daysBetween(dhakaToday(o.createdAt), today);
              return (
                <ListLine
                  key={o.id}
                  href={`/admin/orders/${o.id}`}
                  title={title}
                  label={
                    waited ? `Waiting ${plural(waited, "day")}` : "New today"
                  }
                  tone={waited > SOON ? "red" : "amber"}
                  detail={[
                    o.number,
                    o.company && o.name,
                    formatPhone(o.phone),
                    o.district,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  about={o.items.map((i) => `${i.left} × ${i.name}`).join(", ")}
                  amount={plural(o.remaining, "unit")}
                  when={formatAgo(o.createdAt, now)}
                >
                  <LineStep
                    href={`/admin/deliveries/new?order=${o.id}`}
                    label="Make challan"
                    title={`${o.number}, ${title}`}
                  />
                  <LineContact
                    phone={o.phone}
                    message={orderMessage(o, sender)}
                    title={title}
                  />
                  <LineGap />
                </ListLine>
              );
            })}
          </LineGroup>
          {more > 0 ? (
            <p className="px-5 pb-4 text-[13px] text-muted-foreground">
              and {plural(more, "more order")}, newer than these.
            </p>
          ) : null}
        </div>
      </ListCard>
    </section>
  );
}

type Delivery = Awaited<ReturnType<typeof listDeliveries>>["rows"][number];

/** Send it out, confirm it arrived, then bill the order. */
function step(d: Delivery) {
  const href = `/admin/deliveries/${d.id}`;
  if (d.status === "DRAFT")
    return { href: `${href}#status`, label: "Dispatch" };
  if (d.status === "DISPATCHED")
    return { href: `${href}#status`, label: "Mark delivered" };
  if (d.status === "DELIVERED" && d.order && d.toInvoice)
    return {
      href: `/admin/invoices/new?order=${d.order.id}`,
      label: "Make invoice",
    };
  return { href, label: "Open challan" };
}

function state(d: Delivery, today: string) {
  if (d.status === "DRAFT") {
    const late = daysBetween(dayOf(d.date), today);
    return late > 0
      ? { label: `${plural(late, "day")} past its date`, tone: "red" as const }
      : { label: "Ready to dispatch", tone: "amber" as const };
  }
  if (d.status === "DISPATCHED") {
    const out = daysBetween(
      d.dispatchedAt ? dhakaToday(d.dispatchedAt) : dayOf(d.date),
      today,
    );
    return {
      label:
        out > 0 ? `On the way for ${plural(out, "day")}` : "Sent out today",
      tone: out > SOON ? ("red" as const) : statusTone.DISPATCHED,
    };
  }
  return { label: deliveryStatusName[d.status], tone: statusTone[d.status] };
}

export function DeliveryLines({
  rows,
  today,
  sender,
}: {
  rows: Delivery[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(d) => dayOf(d.date)} today={today}>
      {(d) => {
        const title = d.company || d.name;
        const more = d.items.length - 2;
        return (
          <ListLine
            key={d.id}
            href={`/admin/deliveries/${d.id}`}
            title={title}
            {...state(d, today)}
            detail={[
              d.number,
              d.company && d.name,
              formatPhone(d.phone),
              d.order?.number,
              ...d.repairs,
              d.method,
              d.trackingRef,
              d.receivedBy && `received by ${d.receivedBy}`,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={
              d.items
                .slice(0, 2)
                .map((i) => `${qtyShort(i.quantity)} × ${shownLine(i).name}`)
                .join(", ") + (more > 0 ? ` and ${more} more` : "")
            }
            amount={plural(d.units, "unit")}
            when={formatDay(d.date)}
          >
            <LineStep {...step(d)} title={`${d.number}, ${title}`} />
            <LineContact
              phone={d.phone}
              message={deliveryMessage(
                { ...d, orderNumber: d.order?.number ?? null },
                sender,
              )}
              title={title}
            />
            <a
              href={`/admin/deliveries/${d.id}/pdf`}
              target="_blank"
              rel="noopener"
              className={lineAction}
              title="Challan PDF"
              aria-label={`PDF of ${d.number}`}
            >
              <PdfIcon className="size-[18px]" />
            </a>
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

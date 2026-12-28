// src/components/admin/payment-list.tsx
// The cards and lines of the payments received page. They only draw what they're given.

import { formatPhone, paymentMessage } from "@/lib/admin/format";
import { paymentState } from "@/lib/admin/labels";
import type { getPaymentFigures, listPayments } from "@/lib/admin/payments";
import { formatPrice } from "@/lib/catalog/format";
import { dayOf, formatDay } from "@/lib/quotations/dates";
import { plural } from "@/lib/todo/todo";
import { DayGroups } from "./day-groups";
import { FigureAlert, FigureLink, FigureRow, SplitCard } from "./figure-cards";
import { LineContact, LineStep, ListLine, lineAction } from "./list-line";
import { PdfIcon } from "./pdf-icon";

export function PaymentFigures({
  f,
  when,
  left,
}: {
  f: Awaited<ReturnType<typeof getPaymentFigures>>;
  /** What the list is showing. */
  when?: string;
  left?: boolean;
}) {
  // Money for admins, a count for everyone else
  const figure = (s: { count: number; taka: number | null }) =>
    s.taka === null ? s.count : formatPrice(s.taka);
  return (
    <FigureRow>
      <SplitCard
        label="Payments this month"
        count={f.month.count}
        what={`${f.last.count} last month`}
        parts={[
          {
            n: f.monthAdvances,
            text: "with an advance left",
            colour: "bg-[#f47230]",
          },
          {
            n: f.month.count - f.monthAdvances,
            text: "fully used",
            colour: "bg-white/55",
          },
        ]}
      />
      <FigureLink
        href="/admin/payments?when=month"
        current={when === "month" && !left}
        label="Received this month"
        value={figure(f.month)}
        empty={!f.month.count}
      >
        {f.last.taka === null
          ? "Payments recorded"
          : `${formatPrice(f.last.taka)} last month`}
      </FigureLink>
      <FigureLink
        href="/admin/payments?left=advance"
        current={left && !when}
        label="Advances not used"
        value={figure(f.advances)}
        empty={!f.advances.count}
      >
        {f.advances.count
          ? `${plural(f.advances.count, "payment")} from ${plural(f.advances.customers, "customer")}`
          : "Every payment is on an invoice"}
      </FigureLink>
      <FigureLink
        href="/admin/invoices"
        label="Still to come in"
        value={figure(f.open)}
        empty={!f.open.count}
      >
        {f.open.count ? (
          <>
            {f.open.taka === null ? null : (
              <span>{plural(f.open.count, "invoice")}</span>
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
    </FigureRow>
  );
}

type Payment = Awaited<ReturnType<typeof listPayments>>["rows"][number];

/** An advance goes on an invoice once there's one to pay. */
const step = (p: Payment) =>
  p.unused > 0 && p.customer._count.invoices
    ? { href: `/admin/payments/${p.id}/edit`, label: "Put on invoice" }
    : { href: `/admin/payments/${p.id}`, label: "Open receipt" };

export function PaymentLines({
  rows,
  today,
  sender,
}: {
  rows: Payment[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(p) => dayOf(p.date)} today={today}>
      {(p) => {
        const title = p.customer.company || p.customer.name;
        const paid = p.allocations.map((a) => a.invoice.number);
        return (
          <ListLine
            key={p.id}
            href={`/admin/payments/${p.id}`}
            title={title}
            {...paymentState(p)}
            detail={[
              p.number,
              p.customer.company && p.customer.name,
              formatPhone(p.customer.phone),
              p.mode,
              p.reference,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={
              paid.length
                ? `For ${paid.join(", ")}`
                : p.po
                  ? `Advance for PO ${p.po.number}`
                  : null
            }
            amount={formatPrice(p.amount)}
            when={formatDay(p.date)}
          >
            <LineStep {...step(p)} title={`${p.number}, ${title}`} />
            <LineContact
              phone={p.customer.phone}
              message={paymentMessage({ ...p, name: p.customer.name }, sender)}
              title={title}
            />
            <a
              href={`/admin/payments/${p.id}/pdf`}
              target="_blank"
              rel="noopener"
              className={lineAction}
              title="Money Receipt PDF"
              aria-label={`PDF of ${p.number}`}
            >
              <PdfIcon className="size-[18px]" />
            </a>
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

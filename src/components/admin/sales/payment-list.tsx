// src/components/admin/sales/payment-list.tsx
// The cards and lines of the payments received page. They only draw what they're given.

import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import {
  FigureAlert,
  FigureLink,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineContact,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import {
  PaymentCards,
  sumOrCount,
} from "@/components/admin/shared/lists/payments-frame";
import { PdfIcon } from "@/components/admin/shared/pdf-icon";
import type {
  getPaymentFigures,
  listPayments,
} from "@/lib/admin/sales/payments";
import { paymentState } from "@/lib/admin/shared/labels";
import { paymentMessage } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { dayOf, formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import { plural } from "@/lib/todo/todo";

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
  return (
    <PaymentCards
      base="/admin/payments"
      month={f.month}
      last={f.last}
      monthAdvances={f.monthAdvances}
      advances={f.advances}
      advancesNote={
        f.advances.count
          ? `${plural(f.advances.count, "payment")} from ${plural(f.advances.customers, "customer")}`
          : "Every payment is on an invoice"
      }
      thisMonth="Received this month"
      when={when}
      left={left}
    >
      <FigureLink
        href="/admin/invoices"
        label="Still to come in"
        value={sumOrCount(f.open)}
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
    </PaymentCards>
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

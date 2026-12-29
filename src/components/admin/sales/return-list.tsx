// src/components/admin/sales/return-list.tsx
// The cards and lines of the credit notes and refunds pages. They only draw what they're given.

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
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import { PdfIcon } from "@/components/admin/shared/pdf-icon";
import type {
  getCreditFigures,
  listCreditNotes,
} from "@/lib/admin/sales/credit-notes";
import type { getRefundFigures, listRefunds } from "@/lib/admin/sales/refunds";
import { creditMessage, refundMessage } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { dayOf, formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import { formatMoney } from "@/lib/purchases/money";
import { plural } from "@/lib/todo/todo";

type Sum = { count: number; taka: number | null };

// Money for admins, a count for everyone else
const figure = (s: Sum) => (s.taka === null ? s.count : formatPrice(s.taka));

const split = (customers: Sum, suppliers: Sum) => [
  { n: customers.count, text: "to customers", colour: "bg-white/55" },
  { n: suppliers.count, text: "from suppliers", colour: "bg-white/25" },
];

/* --------------------------------------------------------- credit notes */

export function CreditFigures({
  f,
  kind,
  vat,
}: {
  f: Awaited<ReturnType<typeof getCreditFigures>>;
  /** What the list is showing. */
  kind?: string;
  vat?: boolean;
}) {
  return (
    <FigureRow>
      <SplitCard
        label="Credit notes this year"
        count={f.customers.count + f.suppliers.count}
        what={`${f.thisMonth} this month`}
        parts={split(f.customers, f.suppliers)}
      />
      <FigureLink
        href="/admin/credit-notes?status=CUSTOMER"
        current={kind === "CUSTOMER" && !vat}
        label="Given to customers"
        value={figure(f.customers)}
        empty={!f.customers.count}
      >
        {f.customers.count
          ? `${plural(f.customers.count, "credit note")} this year`
          : "None this year"}
      </FigureLink>
      <FigureLink
        href="/admin/credit-notes?status=SUPPLIER"
        current={kind === "SUPPLIER"}
        label="From suppliers"
        value={figure(f.suppliers)}
        empty={!f.suppliers.count}
      >
        {f.suppliers.count
          ? `${plural(f.suppliers.count, "credit note")} this year`
          : "None this year"}
      </FigureLink>
      <FigureLink
        href="/admin/credit-notes?vat=needed"
        current={vat}
        label="Mushak 6.7 to issue"
        value={f.vatNeeded}
        empty={!f.vatNeeded}
      >
        {f.vatNeeded ? (
          <FigureAlert>Their invoice has a Mushak 6.3</FigureAlert>
        ) : (
          "No VAT form missing"
        )}
      </FigureLink>
    </FigureRow>
  );
}

type Credit = Awaited<ReturnType<typeof listCreditNotes>>["rows"][number];

/** The VAT form first, then the money that's free again. */
function creditStep(c: Credit) {
  if (c.vatNeeded)
    return { href: `/admin/vat/new?credit=${c.id}`, label: "Issue Mushak 6.7" };
  if (c.kind === "CUSTOMER" && c.advance)
    return {
      href: `/admin/refunds/new?customer=${c.partyId}`,
      label: "Refund them",
    };
  return { href: `/admin/credit-notes/${c.id}`, label: "Open credit note" };
}

export function CreditLines({
  rows,
  today,
  sender,
}: {
  rows: Credit[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(c) => dayOf(c.date)} today={today}>
      {(c) => {
        const customer = c.kind === "CUSTOMER";
        const more = c._count.items - c.items.length;
        return (
          <ListLine
            key={c.id}
            href={`/admin/credit-notes/${c.id}`}
            title={c.party}
            label={
              c.vatNeeded
                ? "Mushak 6.7 needed"
                : customer
                  ? "To a customer"
                  : "From a supplier"
            }
            tone={c.vatNeeded ? "red" : customer ? "blue" : "gray"}
            detail={[
              c.number,
              c.contact,
              c.phone && formatPhone(c.phone),
              `for ${c.against}`,
              c.reason,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={
              c.items
                .map((i) => (i.quantity ? `${i.quantity} × ${i.name}` : i.name))
                .join(", ") + (more > 0 ? ` and ${more} more` : "")
            }
            amount={formatMoney(c.total, c.currency)}
            when={formatDay(c.date)}
          >
            <LineStep {...creditStep(c)} title={`${c.number}, ${c.party}`} />
            <LineContact
              phone={c.phone}
              message={
                customer
                  ? creditMessage({ ...c, name: c.contact ?? c.party }, sender)
                  : null
              }
              title={c.party}
            />
            {customer ? (
              <a
                href={`/admin/credit-notes/${c.id}/pdf`}
                target="_blank"
                rel="noopener"
                className={lineAction}
                title="Credit Note PDF"
                aria-label={`PDF of ${c.number}`}
              >
                <PdfIcon className="size-[18px]" />
              </a>
            ) : (
              <LineGap />
            )}
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

/* -------------------------------------------------------------- refunds */

export function RefundFigures({
  f,
  kind,
}: {
  f: Awaited<ReturnType<typeof getRefundFigures>>;
  /** What the list is showing. */
  kind?: string;
}) {
  return (
    <FigureRow>
      <SplitCard
        label="Refunds this year"
        count={f.customers.count + f.suppliers.count}
        what={`${f.thisMonth} this month`}
        parts={split(f.customers, f.suppliers)}
      />
      <FigureLink
        href="/admin/refunds?status=CUSTOMER"
        current={kind === "CUSTOMER"}
        label="Paid back to customers"
        value={figure(f.customers)}
        empty={!f.customers.count}
      >
        {f.customers.count
          ? `${plural(f.customers.count, "refund")} this year`
          : "None this year"}
      </FigureLink>
      <FigureLink
        href="/admin/refunds?status=SUPPLIER"
        current={kind === "SUPPLIER"}
        label="Received from suppliers"
        value={figure(f.suppliers)}
        empty={!f.suppliers.count}
      >
        {f.suppliers.count
          ? `${plural(f.suppliers.count, "refund")} this year`
          : "None this year"}
      </FigureLink>
      <FigureLink
        href="/admin/payments?left=advance"
        label="Customers' advances"
        value={figure(f.advances)}
        empty={!f.advances.count}
      >
        {f.advances.count
          ? `Held for ${plural(f.advances.customers, "customer")}`
          : "Nothing to pay back"}
      </FigureLink>
    </FigureRow>
  );
}

type Refund = Awaited<ReturnType<typeof listRefunds>>["rows"][number];

export function RefundLines({
  rows,
  today,
  sender,
}: {
  rows: Refund[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(r) => dayOf(r.date)} today={today}>
      {(r) => {
        const customer = r.kind === "CUSTOMER";
        return (
          <ListLine
            key={r.id}
            href={`/admin/refunds/${r.id}`}
            title={r.party}
            label={customer ? "Money out" : "Money in"}
            tone={customer ? "amber" : "green"}
            detail={[
              r.number,
              r.contact,
              r.phone && formatPhone(r.phone),
              r.mode,
              r.reference,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={r.from.length ? `Out of payment ${r.from.join(", ")}` : null}
            amount={formatMoney(r.amount, r.currency)}
            when={formatDay(r.date)}
          >
            <LineStep
              href={`/admin/refunds/${r.id}`}
              label="Open refund"
              title={`${r.number}, ${r.party}`}
            />
            <LineContact
              phone={r.phone}
              message={
                customer
                  ? refundMessage({ ...r, name: r.contact ?? r.party }, sender)
                  : null
              }
              title={r.party}
            />
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

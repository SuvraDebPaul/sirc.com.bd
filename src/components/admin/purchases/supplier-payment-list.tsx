// src/components/admin/purchases/supplier-payment-list.tsx
// The cards and lines of the payments made page. They only draw what they're given.

import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import {
  FigureAlert,
  FigureLink,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineContact,
  LineStep,
  ListLine,
} from "@/components/admin/shared/lists/list-line";
import {
  PaymentCards,
  sumOrCount,
} from "@/components/admin/shared/lists/payments-frame";
import { supplierPaymentState } from "@/lib/admin/purchases/purchase-state";
import type {
  getSupplierPaymentFigures,
  listSupplierPayments,
} from "@/lib/admin/purchases/supplier-payments";
import type { getSupplierFigures } from "@/lib/admin/purchases/suppliers";
import { supplierPaymentMessage } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { dayOf, formatDay } from "@/lib/dates";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import { plural } from "@/lib/todo/todo";

export function SupplierPaymentFigures({
  f,
  open,
  when,
  left,
}: {
  f: Awaited<ReturnType<typeof getSupplierPaymentFigures>>;
  /** What's still owed to suppliers. */
  open: Awaited<ReturnType<typeof getSupplierFigures>>;
  /** What the list is showing. */
  when?: string;
  left?: boolean;
}) {
  return (
    <PaymentCards
      base="/admin/supplier-payments"
      month={f.month}
      last={f.last}
      monthAdvances={f.monthAdvances}
      advances={f.advances}
      advancesNote={
        f.advances.count
          ? `${plural(f.advances.count, "payment")} to ${plural(f.advances.suppliers, "supplier")}`
          : "Every payment is on a purchase"
      }
      thisMonth="Paid this month"
      when={when}
      left={left}
    >
      <FigureLink
        href="/admin/purchases?status=UNPAID"
        label="Still to pay"
        value={sumOrCount(open.owed)}
        empty={!open.owed.count}
      >
        {open.owed.count ? (
          <>
            {open.owed.taka === null ? (
              <span>Suppliers waiting</span>
            ) : (
              <span>{plural(open.owed.count, "supplier")}</span>
            )}
            {open.late ? (
              <FigureAlert>{plural(open.late, "bill")} overdue</FigureAlert>
            ) : (
              <span>None overdue</span>
            )}
          </>
        ) : (
          "Every bill is paid"
        )}
      </FigureLink>
    </PaymentCards>
  );
}

type Payment = Awaited<ReturnType<typeof listSupplierPayments>>["rows"][number];

export function SupplierPaymentLines({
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
        const { supplier } = p;
        const href = `/admin/supplier-payments/${p.id}`;
        const paid = p.allocations.map((a) => a.purchase.number);
        const amount = formatMoney(p.amount, p.currency);
        return (
          <ListLine
            key={p.id}
            href={href}
            title={supplier.name}
            {...supplierPaymentState(p)}
            detail={[
              p.number,
              p.mode,
              p.reference,
              p.currency !== TAKA && `${formatPrice(p.amountTaka)} in taka`,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={paid.length ? `For ${paid.join(", ")}` : null}
            amount={amount}
            when={formatDay(p.date)}
          >
            <LineStep
              {...(p.unused > 0 && p.payable
                ? { href: `${href}/edit`, label: "Put on purchase" }
                : { href, label: "Open payment" })}
              title={`${p.number}, ${supplier.name}`}
            />
            <LineContact
              phone={supplier.phone}
              email={supplier.email}
              message={supplierPaymentMessage(
                { ...p, name: supplier.person || supplier.name, amount, paid },
                sender,
              )}
              title={supplier.name}
            />
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

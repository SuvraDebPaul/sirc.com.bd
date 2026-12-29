// src/components/admin/purchases/purchase-list.tsx
// The cards and lines of the purchases page. They only draw what they're given.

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
import { purchaseState } from "@/lib/admin/purchases/purchase-state";
import type {
  getPurchaseFigures,
  listPurchases,
} from "@/lib/admin/purchases/purchases";
import { purchaseMessage } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { dayOf, formatDay } from "@/lib/dates";
import { daysBetween } from "@/lib/invoices/terms";
import { formatMoney } from "@/lib/purchases/money";
import { plural } from "@/lib/todo/todo";

export function PurchaseFigures({
  f,
  view,
  today,
}: {
  f: Awaited<ReturnType<typeof getPurchaseFigures>>;
  /** What the list is showing. */
  view?: string;
  today: string;
}) {
  // Money for admins, a count for everyone else
  const figure = (s: { count: number; taka: number | null }) =>
    s.taka === null ? s.count : formatPrice(s.taka);
  const note = (s: { count: number; taka: number | null }) =>
    s.taka === null ? null : <span>{plural(s.count, "purchase")}</span>;
  return (
    <FigureRow>
      <SplitCard
        label="Goods on the way"
        count={f.onOrder.count}
        what={
          f.onOrder.taka === null
            ? "ordered, not received yet"
            : `worth ${formatPrice(f.onOrder.taka)}`
        }
        parts={[
          { n: f.delayed, text: "late", colour: "bg-[#f47230]" },
          { n: f.coming, text: "on time", colour: "bg-white/55" },
          { n: f.undated, text: "without a date", colour: "bg-white/25" },
        ]}
      />
      <FigureLink
        href="/admin/purchases?status=UNPAID"
        current={view === "UNPAID"}
        label="To pay"
        value={figure(f.owed)}
        empty={!f.owed.count}
      >
        {f.owed.count
          ? (note(f.owed) ?? "Goods or bill already here")
          : "Every bill is paid"}
      </FigureLink>
      <FigureLink
        href="/admin/purchases?status=OVERDUE"
        current={view === "OVERDUE"}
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
          "Nothing is late"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/purchases?status=DRAFT"
        current={view === "DRAFT"}
        label="Drafts to order"
        value={figure(f.draft)}
        empty={!f.draft.count}
      >
        {f.draft.count
          ? (note(f.draft) ?? "Not sent to the supplier yet")
          : "All ordered"}
      </FigureLink>
    </FigureRow>
  );
}

type Purchase = Awaited<ReturnType<typeof listPurchases>>["rows"][number];

function step(p: Purchase) {
  const href = `/admin/purchases/${p.id}`;
  if (p.status === "DRAFT") return { href, label: "Check and order" };
  if (p.payable && p.balance > 0)
    return {
      href: `/admin/supplier-payments/new?purchase=${p.id}`,
      label: "Pay supplier",
    };
  if (p.status === "ORDERED") return { href, label: "Receive goods" };
  return { href, label: "Open purchase" };
}

export function PurchaseLines({
  rows,
  today,
  sender,
}: {
  rows: Purchase[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(p) => dayOf(p.orderDate)} today={today}>
      {(p) => {
        const { supplier } = p;
        const money = (n: number) => formatMoney(n, p.currency);
        const expected = p.expectedDate ? dayOf(p.expectedDate) : null;
        const due = p.dueDate ? dayOf(p.dueDate) : null;
        const toPay = p.payable && p.balance > 0;
        const more = p._count.items - p.items.length;
        return (
          <ListLine
            key={p.id}
            href={`/admin/purchases/${p.id}`}
            title={supplier.name}
            {...purchaseState({ ...p, expected, due }, today)}
            detail={[
              p.number,
              p.forOrder && `for ${p.forOrder}`,
              p.status === "ORDERED" &&
                !due &&
                expected &&
                `expected ${formatDay(expected)}`,
              p.billNumber && `bill ${p.billNumber}`,
              toPay && due && `pay by ${formatDay(due)}`,
              p.balance > 0 &&
                p.amountPaid > 0 &&
                `${money(p.amountPaid)} of ${money(p.total)} paid`,
              p.balance > 0 &&
                p.credited > 0 &&
                `${money(p.credited)} credited`,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={
              p.items
                .map((i) => `${i.quantity.toLocaleString("en-US")} × ${i.name}`)
                .join(", ") + (more > 0 ? ` and ${more} more` : "")
            }
            note={
              toPay && p.reminder
                ? `Reminder for ${formatDay(p.reminder.remindAt)}${p.reminder.note ? `: ${p.reminder.note}` : ""}`
                : null
            }
            // What's still to pay; before and after that, what it's worth
            amount={money(toPay ? p.balance : p.total)}
            when={formatDay(p.orderDate)}
          >
            <LineStep {...step(p)} title={`${p.number}, ${supplier.name}`} />
            <LineContact
              phone={supplier.phone}
              email={supplier.email}
              message={
                p.status === "DRAFT" || p.status === "CANCELLED"
                  ? null
                  : purchaseMessage(
                      { ...p, name: supplier.person || supplier.name },
                      sender,
                    )
              }
              title={supplier.name}
            />
            <LineReminder
              show={Boolean(toPay)}
              kind="BILL"
              id={p.id}
              title={supplier.name}
              reminder={p.reminder}
              today={today}
            />
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

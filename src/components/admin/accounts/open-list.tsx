// src/components/admin/accounts/open-list.tsx
// Who owes what: each customer or supplier with how late they are, their open invoices or
// bills, and what to do about it. It only draws what it's given.

import type { ReactNode } from "react";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import {
  LineContact,
  LineGroup,
  LineStep,
  ListLine,
} from "@/components/admin/shared/lists/list-line";
import { customerMessage, greeting } from "@/lib/admin/shared/messages";
import { addDays, formatDay } from "@/lib/dates";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import {
  ageBands,
  type ageing,
  daysLate,
  type OpenItem,
} from "@/lib/reports/figures";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { More, money } from "./report-parts";

/** Not due, a little late, very late: for the dark card. */
export const ageParts = ([fine, first, ...older]: number[]) => {
  const old = older.reduce((n, b) => n + b, 0);
  return [
    { n: fine, show: money(fine), text: "not due", colour: "bg-white/40" },
    {
      n: first,
      show: money(first),
      text: "under a month late",
      colour: "bg-[#ffb48a]",
    },
    { n: old, show: money(old), text: "longer", colour: "bg-[#f4641c]" },
  ].filter((p) => p.n);
};

/** The later, the darker. */
const bandColour = [
  "bg-foreground/15",
  "bg-[#f8c6a4]",
  "bg-[#f19a60]",
  "bg-[#dc6420]",
  "bg-[#a83a0c]",
];

type Row = ReturnType<typeof ageing>["rows"][number];
type Item = OpenItem & {
  phone: string | null;
  person?: string | null;
  email?: string | null;
  bill?: string | null;
  currency?: string;
  /** In the bill's own currency. */
  foreign?: number;
};

/** Its due date, and how it stands. */
const dueText = (i: Item, today: string, short: boolean) => {
  const late = short ? 0 : daysLate(i.due, today);
  if (!i.due) return "no due date";
  return `due ${formatDay(i.due)}${late ? `, ${plural(late, "day")} late` : ""}`;
};

export function OpenLines({
  of,
  rows,
  items,
  today,
  sender,
}: {
  of: "customer" | "supplier";
  rows: Row[];
  /** The oldest due date first. */
  items: Item[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  const customer = of === "customer";
  const all = rows.map((r) => ({
    ...r,
    late: r.total - r.bands[0],
    items: items.filter((i) => i.partyId === r.partyId),
  }));
  const groups = [
    { title: "Late", rows: all.filter((r) => r.late > 0) },
    { title: "Not late", rows: all.filter((r) => r.total > 0 && !r.late) },
    { title: "Only an advance", rows: all.filter((r) => !r.total) },
  ].filter((g) => g.rows.length);

  const line = (r: (typeof all)[number]): ReactNode => {
    const [first] = r.items;
    const href = `/admin/${of}s/${r.partyId}`;
    const days = first ? daysLate(first.due, today) : 0;
    const soon = first?.due && first.due <= addDays(today, 7);
    const single = r.items.length === 1;
    const word = customer ? "invoice" : "bill";
    const lateItems = r.items.filter((i) => daysLate(i.due, today)).length;
    const itemText = (i: Item) =>
      [
        i.bill && `bill ${i.bill}`,
        // The label already says how late a single one is
        dueText(i, today, single),
        i.currency &&
          i.currency !== TAKA &&
          i.foreign !== undefined &&
          formatMoney(i.foreign, i.currency),
      ]
        .filter(Boolean)
        .join(" · ");
    const contact = r.items.find((i) => i.phone || i.email);
    return (
      <ListLine
        key={r.partyId}
        href={href}
        title={r.party}
        {...(days
          ? { label: `${plural(days, "day")} late`, tone: "red" }
          : !first
            ? { label: "Advance", tone: "blue" }
            : soon
              ? {
                  label:
                    first.due === today
                      ? "Due today"
                      : `Due ${formatDay(first.due as string)}`,
                  tone: "amber",
                }
              : { label: "Not due yet", tone: "gray" })}
        detail={[
          single && `${first.number} · ${itemText(first)}`,
          r.items.length > 1 && `${plural(r.items.length, word)}`,
          r.late > 0 && r.late < r.total && `${money(r.late)} of it late`,
          r.advance > 0 &&
            (customer
              ? `${money(r.advance)} advance held`
              : `${money(r.advance)} advance paid`),
        ]
          .filter(Boolean)
          .join(" · ")}
        amount={r.total ? money(r.total) : money(r.advance)}
        more={
          r.items.length > 1 ? (
            <div className="mt-2">
              <span
                role="img"
                aria-label={ageBands
                  .map((b, n) =>
                    r.bands[n]
                      ? `${money(r.bands[n])} ${n ? `${b} days late` : "not due"}`
                      : "",
                  )
                  .filter(Boolean)
                  .join(", ")}
                className="flex h-1.5 max-w-sm gap-0.5"
              >
                {r.bands.map((n, b) =>
                  n ? (
                    <span
                      key={ageBands[b]}
                      className={cn("rounded-full", bandColour[b])}
                      style={{ flexGrow: n }}
                    />
                  ) : null,
                )}
              </span>
              <div className="mt-0.5 -ml-3">
                <More label={`Show the ${word}s`}>
                  <DocRows>
                    {r.items.map((i) => (
                      <DocRow
                        key={i.id}
                        href={`/admin/${customer ? "invoices" : "purchases"}/${i.id}`}
                        title={i.number}
                        note={itemText(i)}
                      >
                        <span className="font-semibold tabular-nums">
                          {money(i.balance)}
                        </span>
                      </DocRow>
                    ))}
                  </DocRows>
                </More>
              </div>
            </div>
          ) : null
        }
      >
        <LineStep
          {...(!r.total
            ? { href, label: `Open ${of}` }
            : customer
              ? {
                  href: single
                    ? `/admin/payments/new?invoice=${first.id}`
                    : `/admin/payments/new?customer=${r.partyId}`,
                  label: "Record payment",
                }
              : {
                  href: single
                    ? `/admin/supplier-payments/new?purchase=${first.id}`
                    : `/admin/supplier-payments/new?supplier=${r.partyId}`,
                  label: "Pay supplier",
                })}
          title={r.party}
        />
        <LineContact
          phone={contact?.phone ?? null}
          email={contact?.email}
          message={
            customer
              ? customerMessage(
                  {
                    name: r.party,
                    overdue: r.late,
                    overdueInvoices: lateItems,
                  },
                  sender,
                )
              : greeting(contact?.person || r.party, sender)
          }
          title={r.party}
        />
      </ListLine>
    );
  };

  return (
    <div className="@container">
      {groups.map((g) => (
        <LineGroup key={g.title} title={g.title} count={g.rows.length}>
          {g.rows.map(line)}
        </LineGroup>
      ))}
    </div>
  );
}

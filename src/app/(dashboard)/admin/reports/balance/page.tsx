// src/app/(dashboard)/admin/reports/balance/page.tsx
// The balance sheet in plain words: what the business has, what it owes, what's left for the
// owner, and how that came about since the books started.

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  colours,
  DayPicker,
  money,
  Notice,
  ReportFrame,
  SumRow,
} from "@/components/admin/accounts/report-parts";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  FigureBox,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { Panel } from "@/components/admin/shared/page/panel";
import { NO_ACCOUNT } from "@/lib/admin/accounts/balances";
import { balanceSheetAt } from "@/lib/admin/accounts/money";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/dates";
import { readDay, readPeriod } from "@/lib/reports/period";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Balance sheet" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Where each line's details are. They show today's position, so only linked for today. */
const links: Record<string, string> = {
  money: "/admin/money",
  customers: "/admin/reports/receivables",
  "customer-advances": "/admin/reports/receivables",
  suppliers: "/admin/reports/payables",
  "supplier-advances": "/admin/reports/payables",
  stock: "/admin/stock",
  equipment: "/admin/money",
};

export default function BalanceSheetPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <BalanceSheetView {...props} />
    </Suspense>
  );
}

async function BalanceSheetView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const on = readDay(one(sp.on));
  const b = await balanceSheetAt(on.day);
  const now = b.day === on.today;
  const early = b.day !== on.day;
  const href = (key: string) => (now ? links[key] : undefined);
  const inAccounts = [
    ...b.accounts,
    ...(b.unplaced?.net
      ? [{ name: "No account chosen", balance: b.unplaced.net }]
      : []),
  ]
    .map((a) => `${a.name} ${money(a.balance)}`)
    .join(" · ");

  return (
    <ReportFrame
      report="balance"
      title="Balance sheet"
      description={`At the end of ${formatDay(b.day)}`}
      period={period}
      picker={
        <DayPicker here="/admin/reports/balance" on={{ ...on, day: b.day }} />
      }
      download={{ on: b.day }}
    >
      {early ? (
        <Notice>
          The books start on {formatDay(b.day)}, so this is the earliest day
          there is.
        </Notice>
      ) : null}
      {b.start ? null : (
        <Notice>
          <span className="font-semibold">
            No opening balances yet, so this isn&apos;t complete.
          </span>{" "}
          <Link href="/admin/money/start">Enter them</Link> first.
        </Notice>
      )}
      {b.uncosted || b.unknown || b.unplaced ? (
        <Notice>
          <p className="font-semibold">To make this exact</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {b.uncosted ? (
              <li>
                {b.uncosted} product{b.uncosted === 1 ? "" : "s"} in stock{" "}
                {b.uncosted === 1 ? "has" : "have"} no known cost, so{" "}
                {b.uncosted === 1 ? "it counts" : "they count"} as ৳0. Record
                the purchase, or{" "}
                <Link href="/admin/stock">count the stock</Link> with its cost.
              </li>
            ) : null}
            {b.unknown ? (
              <li>
                {b.unknown} invoice{b.unknown === 1 ? " has" : "s have"} items
                with no known cost: see the{" "}
                <Link href="/admin/reports/profit">profit report</Link>.
              </li>
            ) : null}
            {b.unplaced ? (
              <li>
                Some money has{" "}
                <Link href={`/admin/money/${NO_ACCOUNT}`}>
                  no account chosen
                </Link>
                . It&apos;s counted here all the same.
              </li>
            ) : null}
          </ul>
        </Notice>
      ) : null}

      <FigureRow>
        <SplitCard
          label="Yours"
          count={b.haveTotal}
          figure={money(b.worth)}
          what="once everything is paid"
          parts={
            b.worth > 0 && b.oweTotal > 0
              ? [
                  {
                    n: b.oweTotal,
                    show: money(b.oweTotal),
                    text: "owed to others",
                    colour: "bg-white/40",
                  },
                  {
                    n: b.worth,
                    show: money(b.worth),
                    text: "yours",
                    colour: colours.profit,
                  },
                ]
              : []
          }
        />
        <FigureBox label="The business has" value={money(b.haveTotal)}>
          Money, goods and what it&apos;s owed
        </FigureBox>
        <FigureBox
          label="It owes"
          value={money(b.oweTotal)}
          empty={!b.oweTotal}
        >
          Suppliers, tax, loans and advances
        </FigureBox>
        <FigureBox
          label={b.profit < 0 ? "Loss" : "Profit"}
          value={money(b.profit)}
        >
          {b.start ? `Since ${formatDay(b.start)}` : "Since the first record"}
        </FigureBox>
      </FigureRow>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Panel title="What the business has" bodyClassName="@container p-2">
          <dl>
            {b.have.length ? null : (
              <p className="px-3 py-2.5 text-sm text-muted-foreground">
                Nothing recorded.
              </p>
            )}
            {b.have.map((l) => (
              <div key={l.key}>
                <SumRow
                  label={l.label}
                  note={l.key === "money" ? inAccounts : l.note}
                  amount={l.amount}
                  href={href(l.key)}
                  share={b.haveTotal > 0 ? l.amount / b.haveTotal : 0}
                  colour={colours.sales}
                />
              </div>
            ))}
            <SumRow label="Total" amount={b.haveTotal} total />
          </dl>
        </Panel>
        <Panel title="What it owes" bodyClassName="@container p-2">
          <dl>
            {b.owe.length ? null : (
              <p className="px-3 py-2.5 text-sm text-muted-foreground">
                Nothing to pay anyone.
              </p>
            )}
            {b.owe.map((l) => (
              <SumRow
                key={l.key}
                label={l.label}
                note={l.note}
                amount={l.amount}
                href={href(l.key)}
                // Against what the business has, so both sides can be compared
                share={b.haveTotal > 0 ? l.amount / b.haveTotal : 0}
              />
            ))}
            <SumRow label="Total" amount={b.oweTotal} total />
          </dl>
        </Panel>
      </div>

      <Panel
        title="How your share came about"
        description={
          b.start
            ? `Since the books started on ${formatDay(b.start)}.`
            : undefined
        }
        bodyClassName="@container p-2"
      >
        <dl>
          <SumRow
            label={
              b.start
                ? "Yours on the day the books started"
                : "Opening balances"
            }
            amount={b.startWorth}
          />
          {b.ownerIn ? (
            <SumRow label="Money you put in" amount={b.ownerIn} />
          ) : null}
          {b.ownerOut ? (
            <SumRow label="Money you took out" amount={-b.ownerOut} />
          ) : null}
          <SumRow
            label={b.profit < 0 ? "Loss" : "Profit"}
            note="Before income tax"
            amount={b.profit}
          />
          {b.counted ? (
            <SumRow
              label="Stock counted in or corrected"
              note="At cost"
              amount={b.counted}
            />
          ) : null}
          {b.difference ? (
            <SumRow
              label="Stock and cost differences"
              note="What the records don't explain. A few taka is only rounding. A large one usually means goods bought under a typed name instead of a catalogue product, more sent out than came in, or units sold at a different cost from the stock average."
              amount={b.difference}
            />
          ) : null}
          <SumRow label="Yours now" amount={b.worth} total />
        </dl>
      </Panel>
      <p className="px-1 text-sm text-muted-foreground">
        Wear on equipment is only counted when you record it. Have your
        accountant check the figures before using them for a tax return or a
        bank.
      </p>
    </ReportFrame>
  );
}

// src/app/(dashboard)/admin/reports/balance/page.tsx
// The balance sheet in plain words: what the business has, what it owes, what's left for the
// owner, and how that came about since the books started.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  DayPicker,
  Figures,
  Heading,
  money,
  Notice,
  ReportFrame,
} from "@/components/admin/report-parts";
import { card } from "@/components/admin/styles";
import { balanceSheetAt, NO_ACCOUNT } from "@/lib/admin/money";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/quotations/dates";
import { readDay, readPeriod } from "@/lib/reports/period";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Balance sheet" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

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
    <Suspense fallback={<AdminPageSkeleton />}>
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

  return (
    <ReportFrame
      report="balance"
      title="Balance sheet"
      description={`At the end of ${formatDay(b.day)}`}
      period={period}
      dated={false}
      download={{ on: b.day }}
    >
      <DayPicker here="/admin/reports/balance" on={{ ...on, day: b.day }} />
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
          <Link
            href="/admin/money/start"
            className="font-semibold underline underline-offset-2"
          >
            Enter them
          </Link>{" "}
          first.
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
                <Link
                  href="/admin/stock"
                  className="font-semibold underline underline-offset-2"
                >
                  count the stock
                </Link>{" "}
                with its cost.
              </li>
            ) : null}
            {b.unknown ? (
              <li>
                {b.unknown} invoice{b.unknown === 1 ? " has" : "s have"} items
                with no known cost: see the{" "}
                <Link
                  href="/admin/reports/profit"
                  className="font-semibold underline underline-offset-2"
                >
                  profit report
                </Link>
                .
              </li>
            ) : null}
            {b.unplaced ? (
              <li>
                Some money has{" "}
                <Link
                  href={`/admin/money/${NO_ACCOUNT}`}
                  className="font-semibold underline underline-offset-2"
                >
                  no account chosen
                </Link>
                . It&apos;s counted here all the same.
              </li>
            ) : null}
          </ul>
        </Notice>
      ) : null}

      <Figures
        label="Balance sheet"
        items={[
          { label: "The business has", value: money(b.haveTotal) },
          { label: "It owes", value: money(b.oweTotal) },
          {
            label: "Yours",
            value: money(b.worth),
            note: "What's left once everything is paid",
            tone: b.worth < 0 ? "bad" : undefined,
          },
        ]}
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Side
          title="What the business has"
          total={b.haveTotal}
          empty="Nothing recorded."
        >
          {b.have.map((l) => (
            <div key={l.key}>
              <Line
                label={l.label}
                note={l.note}
                amount={l.amount}
                href={href(l.key)}
              />
              {l.key === "money" ? (
                <ul className="px-5 pb-3 text-xs text-muted-foreground">
                  {[
                    ...b.accounts,
                    ...(b.unplaced?.net
                      ? [
                          {
                            id: NO_ACCOUNT,
                            name: "No account chosen",
                            balance: b.unplaced.net,
                          },
                        ]
                      : []),
                  ].map((a) => (
                    <li
                      key={a.id}
                      className="flex justify-between gap-4 border-l pl-3 leading-6"
                    >
                      <span>{a.name}</span>
                      <span className="tabular-nums">{money(a.balance)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </Side>
        <Side
          title="What it owes"
          total={b.oweTotal}
          empty="Nothing to pay anyone."
        >
          {b.owe.map((l) => (
            <Line
              key={l.key}
              label={l.label}
              note={l.note}
              amount={l.amount}
              href={href(l.key)}
            />
          ))}
        </Side>
      </div>

      <div>
        <Heading
          title="How your share came about"
          note={
            b.start ? `Since the books started on ${formatDay(b.start)}.` : null
          }
        />
        <section
          aria-label="Your share"
          className={cn(card, "overflow-hidden")}
        >
          <dl className="divide-y">
            <Line
              label={
                b.start
                  ? "Yours on the day the books started"
                  : "Opening balances"
              }
              amount={b.startWorth}
            />
            {b.ownerIn ? (
              <Line label="Money you put in" amount={b.ownerIn} />
            ) : null}
            {b.ownerOut ? (
              <Line label="Money you took out" amount={-b.ownerOut} />
            ) : null}
            <Line
              label={b.profit < 0 ? "Loss" : "Profit"}
              note="Before income tax"
              amount={b.profit}
            />
            {b.counted ? (
              <Line
                label="Stock counted in or corrected"
                note="At cost"
                amount={b.counted}
              />
            ) : null}
            {b.difference ? (
              <Line
                label="Stock and cost differences"
                note="See below"
                amount={b.difference}
              />
            ) : null}
            <Line label="Yours now" amount={b.worth} total />
          </dl>
        </section>
        {b.difference ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Differences are what the records don&apos;t explain. A few taka is
            only rounding. A large one usually means goods that were bought
            under a typed name instead of a catalogue product, more sent out
            than came in, or units sold at a different cost from the stock
            average.
          </p>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">
        Wear on equipment is only counted when you record it. Have your
        accountant check the figures before using them for a tax return or a
        bank.
      </p>
    </ReportFrame>
  );
}

function Side({
  title,
  total,
  empty,
  children,
}: {
  title: string;
  total: number;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section aria-label={title} className={cn(card, "overflow-hidden")}>
      <h2 className="border-b px-5 py-3.5 font-heading text-base font-semibold">
        {title}
      </h2>
      <dl className="divide-y">
        {children.length ? (
          children
        ) : (
          <div className="px-5 py-3 text-sm text-muted-foreground">{empty}</div>
        )}
        <Line label="Total" amount={total} total />
      </dl>
    </section>
  );
}

function Line({
  label,
  note,
  amount,
  href,
  total,
}: {
  label: string;
  note?: string;
  amount: number;
  href?: string;
  total?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex items-baseline justify-between gap-4 px-5 py-3 text-sm",
        total && "bg-muted/30 font-semibold",
        href && "hover:bg-muted/40",
      )}
    >
      <dt>
        {href ? (
          <Link
            href={href}
            className="after:absolute after:inset-0 hover:text-primary"
          >
            {label}
          </Link>
        ) : (
          label
        )}
        {note ? (
          <span className="block text-xs font-normal text-muted-foreground">
            {note}
          </span>
        ) : null}
      </dt>
      <dd
        className={cn(
          "shrink-0 tabular-nums",
          total && "font-heading text-lg",
          total && amount < 0 && "text-destructive",
        )}
      >
        {money(amount || 0)}
      </dd>
    </div>
  );
}

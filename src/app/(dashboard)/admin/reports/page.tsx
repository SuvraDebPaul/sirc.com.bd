// src/app/(dashboard)/admin/reports/page.tsx
// The business at a glance: sales, profit and money for a period, and where it stands today.

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProfitChart } from "@/components/admin/accounts/profit-chart";
import {
  colours,
  money,
  Notice,
  percent,
  ReportFrame,
  SumRow,
  signed,
} from "@/components/admin/accounts/report-parts";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import {
  FigureBox,
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { hrefWith } from "@/components/admin/shared/lists/list-page";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  accountBalances,
  figuresBefore,
  moneyMoves,
} from "@/lib/admin/accounts/balances";
import {
  deliveredNotInvoiced,
  otherCostsBetween,
  payables,
  receivables,
  salesBetween,
  stockValue,
} from "@/lib/admin/accounts/reports";
import { requireAdmin } from "@/lib/auth/session";
import { dhakaToday } from "@/lib/dates";
import { marginOf, profitOf } from "@/lib/reports/figures";
import {
  chartMonths,
  monthEnd,
  monthLabel,
  monthStart,
  readPeriod,
} from "@/lib/reports/period";
import { one } from "@/lib/search-params";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Business reports" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function ReportSummaryPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <ReportSummaryView {...props} />
    </Suspense>
  );
}

async function ReportSummaryView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const months = chartMonths(period, dhakaToday());
  // One read covers the period and the chart
  const from = [period.from, monthStart(months[0])].sort()[0];
  const to = [period.to, monthEnd(months[months.length - 1])].sort()[1];
  const [sales, others, moves, owed, owing, stock, waiting, accounts, before] =
    await Promise.all([
      salesBetween(from, to),
      otherCostsBetween(from, to),
      moneyMoves(period.from, period.to),
      receivables(),
      payables(),
      stockValue(),
      deliveredNotInvoiced(),
      accountBalances(),
      figuresBefore(period),
    ]);
  const p = profitOf(sales, others, period.from, period.to);
  const invoices = sales.filter(
    (s) => !s.creditOf && s.day >= period.from && s.day <= period.to,
  ).length;
  const unknown = sales.some(
    (s) =>
      s.day >= period.from &&
      s.day <= period.to &&
      s.lines.some((l) => l.unknown > 0),
  );
  const chart = months.map((m) => {
    const r = profitOf(sales, others, monthStart(m), monthEnd(m));
    return { label: monthLabel(m), sales: r.revenue, profit: r.net };
  });
  const out = moves.suppliers + moves.expenses;
  const other = p.gross - p.net;

  return (
    <ReportFrame
      report="summary"
      title="Business reports"
      description={period.label}
      period={period}
    >
      <FigureRow>
        <SplitCard
          label={p.net < 0 ? "Loss" : "Profit"}
          count={p.revenue}
          figure={money(p.net)}
          what={
            unknown
              ? "some costs are missing"
              : `${percent(marginOf(p.net, p.revenue))} of sales`
          }
          // Only when they add up to the sales
          parts={
            p.net > 0 && p.goods > 0 && other > 0
              ? [
                  {
                    n: p.goods,
                    show: money(p.goods),
                    text: "goods",
                    colour: "bg-white/55",
                  },
                  {
                    n: other,
                    show: money(other),
                    text: "other costs",
                    colour: "bg-white/30",
                  },
                  {
                    n: p.net,
                    show: percent(marginOf(p.net, p.revenue)),
                    text: "kept",
                    colour: colours.profit,
                  },
                ]
              : []
          }
        />
        <FigureLink
          href={hrefWith("/admin/reports/sales", period.query)}
          label="Sales"
          value={money(p.revenue)}
          empty={!p.revenue}
        >
          {before
            ? `${money(before.revenue)} ${before.name}`
            : `${plural(invoices, "invoice")}, without VAT and AIT`}
        </FigureLink>
        <FigureBox
          label="Money in"
          value={money(moves.received)}
          empty={!moves.received}
        >
          Received from customers
        </FigureBox>
        <FigureBox label="Money out" value={money(out)} empty={!out}>
          Suppliers and expenses
        </FigureBox>
      </FigureRow>

      {waiting.rows.length ? (
        <Notice>
          <p>
            <span className="font-semibold">
              {plural(waiting.rows.length, "delivered order")}{" "}
              {waiting.rows.length === 1 ? "has" : "have"} no invoice
            </span>{" "}
            ({money(waiting.total)}), so{" "}
            {waiting.rows.length === 1 ? "it isn't" : "they aren't"} in these
            figures:{" "}
            {waiting.rows.slice(0, 8).map((o, i) => (
              <span key={o.id}>
                {i ? ", " : ""}
                <Link href={`/admin/orders/${o.id}`}>{o.number}</Link>
              </span>
            ))}
            {waiting.rows.length > 8
              ? ` and ${waiting.rows.length - 8} more`
              : ""}
          </p>
        </Notice>
      ) : null}

      <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <ProfitChart data={chart} />
        <Panel title="Today" bodyClassName="p-2">
          <dl>
            <SumRow
              label="Money in the accounts"
              note={
                accounts.start
                  ? "Bank, cash and wallets"
                  : "Opening balances aren't entered yet"
              }
              amount={accounts.total}
              href="/admin/money"
              strong
            />
            <SumRow
              label="Customers owe you"
              note={
                owed.late ? `${money(owed.late)} is late` : "Nothing is late"
              }
              amount={owed.total}
              href={hrefWith("/admin/reports/receivables", period.query)}
              strong
            />
            <SumRow
              label="You owe suppliers"
              note={
                owing.late ? `${money(owing.late)} is late` : "Nothing is late"
              }
              amount={owing.total}
              href={hrefWith("/admin/reports/payables", period.query)}
              strong
            />
            <SumRow
              label="Stock on the shelf"
              note={
                stock.uncosted
                  ? `${plural(stock.uncosted, "product")} with no cost yet`
                  : "At average cost"
              }
              amount={stock.taka}
              href="/admin/stock"
              strong
            />
          </dl>
        </Panel>
      </div>

      <Panel
        title="Money in and out of each account"
        description="By the date it moved, with VAT, import costs and advances, so it won't match profit."
        bodyClassName="p-2"
      >
        {moves.rows.length ? (
          <>
            <DocRows>
              {moves.rows.map((r) => (
                <DocRow
                  key={r.id}
                  href={hrefWith(`/admin/money/${r.id}`, period.query)}
                  title={r.name}
                  note={[
                    r.received && `${money(r.received)} from customers`,
                    r.suppliers && `${money(r.suppliers)} to suppliers`,
                    r.expenses && `${money(r.expenses)} expenses`,
                    r.other && `${signed(r.other)} transfers and other`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                >
                  <span
                    className={cn(
                      "font-semibold whitespace-nowrap tabular-nums",
                      r.change > 0 && "text-emerald-700",
                    )}
                  >
                    {signed(r.change)}
                  </span>
                </DocRow>
              ))}
            </DocRows>
            <dl>
              <SumRow
                label="Change in all accounts"
                note={
                  moves.other
                    ? `With ${signed(moves.other)} of your own money, loans, tax paid and equipment`
                    : undefined
                }
                amount={moves.change}
                total
              />
            </dl>
          </>
        ) : (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No payments or expenses in this period.
          </p>
        )}
      </Panel>
    </ReportFrame>
  );
}

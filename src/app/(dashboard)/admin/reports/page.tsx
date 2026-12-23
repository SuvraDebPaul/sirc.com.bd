// src/app/(dashboard)/admin/reports/page.tsx
// The business at a glance: sales, profit and money for a period, and where it stands today.

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { ProfitChart } from "@/components/admin/profit-chart";
import {
  Figures,
  Heading,
  money,
  Notice,
  percent,
  ReportFrame,
  totalRow,
} from "@/components/admin/report-parts";
import { hrefWith, TableFrame } from "@/components/admin/ui";
import { accountBalances, moneyMoves } from "@/lib/admin/money";
import {
  deliveredNotInvoiced,
  otherCostsBetween,
  payables,
  receivables,
  salesBetween,
  stockValue,
} from "@/lib/admin/reports";
import { requireAdmin } from "@/lib/auth/session";
import { dhakaToday } from "@/lib/quotations/dates";
import { marginOf, profitOf } from "@/lib/reports/figures";
import {
  chartMonths,
  monthEnd,
  monthLabel,
  monthStart,
  readPeriod,
} from "@/lib/reports/period";

export const metadata: Metadata = { title: "Business reports" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function ReportSummaryPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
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
  const [sales, others, moves, owed, owing, stock, waiting, accounts] =
    await Promise.all([
      salesBetween(from, to),
      otherCostsBetween(from, to),
      moneyMoves(period.from, period.to),
      receivables(),
      payables(),
      stockValue(),
      deliveredNotInvoiced(),
      accountBalances(),
    ]);
  const p = profitOf(sales, others, period.from, period.to);
  const invoices = sales.filter(
    (s) => s.day >= period.from && s.day <= period.to,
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

  return (
    <ReportFrame
      report="summary"
      title="Business reports"
      description={period.label}
      period={period}
    >
      <Figures
        label="This period"
        items={[
          {
            label: "Sales",
            value: money(p.revenue),
            note: `${invoices} invoice${invoices === 1 ? "" : "s"}, without VAT and AIT`,
            href: hrefWith("/admin/reports/sales", period.query),
          },
          {
            label: "Profit",
            value: money(p.net),
            note: unknown
              ? "Some costs are missing"
              : `${percent(marginOf(p.net, p.revenue))} of sales`,
            href: hrefWith("/admin/reports/profit", period.query),
            tone: p.net < 0 ? "bad" : undefined,
          },
          {
            label: "Money in",
            value: money(moves.received),
            note: "Received from customers",
          },
          {
            label: "Money out",
            value: money(out),
            note: "Suppliers and expenses",
          },
        ]}
      />

      {waiting.rows.length ? (
        <Notice>
          <p>
            <span className="font-semibold">
              {waiting.rows.length} delivered order
              {waiting.rows.length === 1 ? " has" : "s have"} no invoice
            </span>{" "}
            ({money(waiting.total)}), so{" "}
            {waiting.rows.length === 1 ? "it isn't" : "they aren't"} in these
            figures:{" "}
            {waiting.rows.slice(0, 8).map((o, i) => (
              <span key={o.id}>
                {i ? ", " : ""}
                <Link
                  href={`/admin/orders/${o.id}`}
                  className="font-mono font-semibold underline underline-offset-2"
                >
                  {o.number}
                </Link>
              </span>
            ))}
            {waiting.rows.length > 8
              ? ` and ${waiting.rows.length - 8} more`
              : ""}
          </p>
        </Notice>
      ) : null}

      <ProfitChart data={chart} />

      <div>
        <Heading title="Where the business stands today" />
        <Figures
          label="Today"
          items={[
            {
              label: "Money in the accounts",
              value: money(accounts.total),
              note: accounts.start
                ? "Bank, cash and wallets"
                : "Opening balances aren't entered yet",
              href: "/admin/money",
              tone: accounts.total < 0 ? "bad" : undefined,
            },
            {
              label: "Customers owe you",
              value: money(owed.total),
              note: owed.late
                ? `${money(owed.late)} is late`
                : "Nothing is late",
              href: hrefWith("/admin/reports/receivables", period.query),
              tone: owed.late ? "warn" : undefined,
            },
            {
              label: "You owe suppliers",
              value: money(owing.total),
              note: owing.late
                ? `${money(owing.late)} is late`
                : "Nothing is late",
              href: hrefWith("/admin/reports/payables", period.query),
              tone: owing.late ? "warn" : undefined,
            },
            {
              label: "Stock on the shelf",
              value: money(stock.taka),
              note: stock.uncosted
                ? `${stock.uncosted} product${stock.uncosted === 1 ? " has" : "s have"} no cost yet`
                : "At average cost",
              href: "/admin/stock",
            },
          ]}
        />
      </div>

      <div>
        <Heading
          title="Money in and out"
          note="By the date it moved, VAT included. Import costs and advances are in here too, so it won't match profit. Other is transfers, your own money, loans, tax paid and equipment."
        />
        {moves.rows.length ? (
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col" className="text-right">
                  From customers
                </th>
                <th scope="col" className="text-right">
                  To suppliers
                </th>
                <th scope="col" className="text-right">
                  Expenses
                </th>
                <th scope="col" className="text-right">
                  Other
                </th>
                <th scope="col" className="text-right">
                  Change
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {moves.rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-medium">{r.name}</td>
                  <td className="text-right">{money(r.received)}</td>
                  <td className="text-right">{money(r.suppliers)}</td>
                  <td className="text-right">{money(r.expenses)}</td>
                  <td className="text-right">{money(r.other)}</td>
                  <td className="text-right font-semibold">
                    {money(r.change)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className={totalRow}>
              <tr>
                <th scope="row">Total</th>
                <td className="text-right">{money(moves.received)}</td>
                <td className="text-right">{money(moves.suppliers)}</td>
                <td className="text-right">{money(moves.expenses)}</td>
                <td className="text-right">{money(moves.other)}</td>
                <td className="text-right">{money(moves.change)}</td>
              </tr>
            </tfoot>
          </TableFrame>
        ) : (
          <p className="text-sm text-muted-foreground">
            No payments or expenses in this period.
          </p>
        )}
      </div>
    </ReportFrame>
  );
}

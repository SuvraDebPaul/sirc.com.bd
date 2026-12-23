// src/app/(dashboard)/admin/reports/profit/page.tsx
// Profit and loss for a period in plain words, and what each invoice earned.
import { TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  Heading,
  money,
  Notice,
  percent,
  ReportFrame,
} from "@/components/admin/report-parts";
import { card } from "@/components/admin/styles";
import { EmptyState, TableFrame } from "@/components/admin/ui";
import {
  importCostsBetween,
  otherCostsBetween,
  salesBetween,
} from "@/lib/admin/reports";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/quotations/dates";
import { marginOf, profitOf } from "@/lib/reports/figures";
import { readPeriod } from "@/lib/reports/period";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Profit report" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Rows shown on the page; the download has everything. */
const SHOWN = 50;

export default function ProfitReportPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <ProfitReportView {...props} />
    </Suspense>
  );
}

async function ProfitReportView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const { from, to } = period;
  const [sales, others, imports] = await Promise.all([
    salesBetween(from, to),
    otherCostsBetween(from, to),
    importCostsBetween(from, to),
  ]);
  const p = profitOf(sales, others, from, to);
  const unknown = sales.flatMap((s) =>
    s.lines
      .filter((l) => l.unknown > 0)
      .map((l) => ({ ...l, id: s.id, number: s.number })),
  );
  const newest = [...sales].reverse();

  return (
    <ReportFrame
      report="profit"
      title="Profit"
      description={period.label}
      period={period}
    >
      {unknown.length ? (
        <Notice>
          <p className="font-semibold">
            {unknown.length} sold item{unknown.length === 1 ? " has" : "s have"}{" "}
            no known cost, so profit looks higher than it is
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {unknown.slice(0, 8).map((l, i) => (
              <li key={`${l.id}-${i}`}>
                {l.unknown} × {l.name} on{" "}
                <Link
                  href={`/admin/invoices/${l.id}`}
                  className="font-mono font-semibold underline underline-offset-2"
                >
                  {l.number}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2">
            {unknown.length > 8 ? `And ${unknown.length - 8} more. ` : ""}Record
            the purchase, or a stock count with its cost. For services such as
            calibration this is normal.
          </p>
        </Notice>
      ) : null}

      <section
        aria-label="Profit and loss"
        className={cn(card, "overflow-hidden")}
      >
        <dl className="divide-y">
          <Line
            label="Sales"
            note={
              p.credited
                ? `Without VAT and AIT, after ${money(p.credited)} of credit notes`
                : "Invoices without VAT and AIT"
            }
            amount={p.revenue}
            strong
          />
          <Line
            label="What the goods cost"
            note={
              p.creditedGoods
                ? `With import costs, less ${money(p.creditedGoods)} for goods on credit notes`
                : "Purchase price with import costs"
            }
            amount={-p.goods}
          />
          <Line
            label="Profit on goods"
            note={`${percent(marginOf(p.gross, p.revenue))} of sales`}
            amount={p.gross}
            strong
          />
          {p.deals.map((c) => (
            <Line
              key={`d-${c.label}`}
              label={c.label}
              note="Spent on sales orders"
              amount={-c.amount}
            />
          ))}
          {p.running.map((c) => (
            <Line
              key={`r-${c.label}`}
              label={c.label}
              note="Running cost"
              amount={-c.amount}
            />
          ))}
          {p.bank ? (
            <Line
              label="Bank charges"
              note="On customer payments and transfers"
              amount={-p.bank}
            />
          ) : null}
          {p.exchange ? (
            <Line
              label={p.exchange > 0 ? "Exchange loss" : "Exchange gain"}
              note="When a supplier paid money back"
              amount={-p.exchange}
            />
          ) : null}
          {p.stock ? (
            <Line
              label="Stock damaged, lost, used or sent back"
              note="At average cost"
              amount={-p.stock}
            />
          ) : null}
          {p.income ? (
            <Line
              label="Other income"
              note="Bank interest and other money that isn't a sale"
              amount={p.income}
            />
          ) : null}
          <Line
            label={p.net < 0 ? "Loss" : "Profit"}
            note={`${percent(marginOf(p.net, p.revenue))} of sales, before income tax`}
            amount={p.net}
            total
          />
        </dl>
      </section>
      {imports ? (
        <p className="text-sm text-muted-foreground">
          {money(imports)} of import costs were recorded in this period.
          They&apos;re part of what those goods cost, and count when the goods
          are sold.
        </p>
      ) : null}

      <div>
        <Heading
          title="Profit on each invoice"
          note={`Sales less what the goods cost, before other expenses.${newest.length > SHOWN ? ` The latest ${SHOWN} of ${newest.length}. The Excel file has them all.` : ""}`}
        />
        {newest.length ? (
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Customer</th>
                <th scope="col" className="text-right">
                  Sales
                </th>
                <th scope="col" className="text-right">
                  Goods cost
                </th>
                <th scope="col" className="text-right">
                  Profit
                </th>
                <th scope="col" className="text-right">
                  Margin
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {newest.slice(0, SHOWN).map((s) => {
                const profit = s.revenue - s.cost;
                const missing = s.lines.some((l) => l.unknown > 0);
                return (
                  <tr key={s.id} className="relative">
                    <td>
                      <Link
                        href={
                          s.creditOf
                            ? `/admin/credit-notes/${s.id}`
                            : `/admin/invoices/${s.id}`
                        }
                        className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                      >
                        {s.number}
                      </Link>
                      <span className="block text-xs whitespace-nowrap text-muted-foreground">
                        {formatDay(s.day)}
                        {s.creditOf ? " · credit note" : ""}
                      </span>
                    </td>
                    <td>{s.customer}</td>
                    <td className="text-right">{money(s.revenue)}</td>
                    <td className="text-right">
                      {money(s.cost)}
                      {missing ? (
                        <span className="block text-xs text-amber-700">
                          Part missing
                        </span>
                      ) : null}
                    </td>
                    <td
                      className={cn(
                        "text-right font-semibold",
                        profit < 0 && "text-destructive",
                      )}
                    >
                      {money(profit)}
                    </td>
                    <td className="text-right text-muted-foreground">
                      {percent(marginOf(profit, s.revenue))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableFrame>
        ) : (
          <EmptyState
            icon={TrendingUp}
            title="No invoices in this period"
            text="Profit is worked out from sent invoices, purchases and expenses."
          />
        )}
      </div>
    </ReportFrame>
  );
}

function Line({
  label,
  note,
  amount,
  strong,
  total,
}: {
  label: string;
  note?: string;
  amount: number;
  strong?: boolean;
  total?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4 px-5 py-3 text-sm",
        (strong || total) && "bg-muted/30",
      )}
    >
      <dt>
        <span className={cn((strong || total) && "font-semibold")}>
          {label}
        </span>
        {note ? (
          <span className="block text-xs text-muted-foreground sm:ml-2 sm:inline">
            {note}
          </span>
        ) : null}
      </dt>
      <dd
        className={cn(
          "shrink-0 tabular-nums",
          (strong || total) && "font-semibold",
          total && "font-heading text-xl",
          total && amount < 0 && "text-destructive",
        )}
      >
        {/* −0 for a cost of nothing */}
        {money(amount || 0)}
      </dd>
    </div>
  );
}

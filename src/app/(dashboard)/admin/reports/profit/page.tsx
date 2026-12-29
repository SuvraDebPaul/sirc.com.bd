// src/app/(dashboard)/admin/reports/profit/page.tsx
// Profit and loss for a period in plain words, and what each invoice earned.

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  colours,
  money,
  Notice,
  percent,
  ReportFrame,
  SumRow,
} from "@/components/admin/accounts/report-parts";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  FigureBox,
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { FilterMenu } from "@/components/admin/shared/lists/filter-menu";
import { LineStep, ListLine } from "@/components/admin/shared/lists/list-line";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
} from "@/components/admin/shared/lists/list-page";
import { Panel } from "@/components/admin/shared/page/panel";
import { figuresBefore } from "@/lib/admin/accounts/balances";
import {
  importCostsBetween,
  otherCostsBetween,
  salesBetween,
} from "@/lib/admin/accounts/reports";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/dates";
import { marginOf, profitOf } from "@/lib/reports/figures";
import { readPeriod } from "@/lib/reports/period";
import { one } from "@/lib/search-params";
import { plural } from "@/lib/todo/todo";

export const metadata: Metadata = { title: "Profit report" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Rows shown on the page; the download has everything. */
const SHOWN = 50;

/** How the invoices are listed; `sign` turns profit into the order. */
const orders = [
  { key: "new", label: "Newest first", sign: 0 },
  { key: "most", label: "Most profit first", sign: -1 },
  { key: "least", label: "Least profit first", sign: 1 },
];

export default function ProfitReportPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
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
  const [sales, others, imports, before] = await Promise.all([
    salesBetween(from, to),
    otherCostsBetween(from, to),
    importCostsBetween(from, to),
    figuresBefore(period),
  ]);
  const p = profitOf(sales, others, from, to);
  const unknown = sales.flatMap((s) =>
    s.lines
      .filter((l) => l.unknown > 0)
      .map((l) => ({ ...l, id: s.id, number: s.number })),
  );
  const sort = orders.find((o) => o.key === one(sp.sort)) ?? orders[0];
  const earned = (s: (typeof sales)[number]) => s.revenue - s.cost;
  const listed = [...sales].reverse();
  if (sort.sign) listed.sort((a, b) => (earned(a) - earned(b)) * sort.sign);
  const other = p.gross - p.net;
  /** Of the sales, for the bars. */
  const share = (n: number) => (p.revenue > 0 ? Math.abs(n) / p.revenue : 0);
  const cost = (label: string, note: string, amount: number, key = label) => (
    <SumRow
      key={key}
      label={label}
      note={note}
      amount={-amount}
      share={share(amount)}
    />
  );

  return (
    <ReportFrame
      report="profit"
      title="Profit"
      description={period.label}
      period={period}
    >
      <FigureRow>
        <SplitCard
          label={
            p.net < 0 ? "Loss, before income tax" : "Profit, before income tax"
          }
          count={p.revenue}
          figure={money(p.net)}
          what={
            before
              ? `${money(before.net)} ${before.name}`
              : `${percent(marginOf(p.net, p.revenue))} of sales`
          }
          parts={[]}
        />
        <FigureLink
          href={hrefWith("/admin/reports/sales", period.query)}
          label="Sales"
          value={money(p.revenue)}
          empty={!p.revenue}
        >
          Without VAT and AIT
        </FigureLink>
        <FigureBox
          label="Profit on goods"
          value={money(p.gross)}
          empty={!p.gross}
        >
          {percent(marginOf(p.gross, p.revenue))} of sales
        </FigureBox>
        <FigureBox label="Other costs" value={money(other || 0)} empty={!other}>
          Running costs, deals and bank charges
        </FigureBox>
      </FigureRow>

      {unknown.length ? (
        <Notice>
          <p className="font-semibold">
            {plural(unknown.length, "sold item")}{" "}
            {unknown.length === 1 ? "has" : "have"} no known cost, so profit
            looks higher than it is
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {unknown.slice(0, 8).map((l, i) => (
              <li key={`${l.id}-${i}`}>
                {l.unknown} × {l.name} on{" "}
                <Link href={`/admin/invoices/${l.id}`}>{l.number}</Link>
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

      <Panel
        title="From sales to profit"
        description="The bars show each amount against the sales."
        bodyClassName="@container p-2"
      >
        <dl>
          <SumRow
            label="Sales"
            note={
              p.credited
                ? `Without VAT and AIT, after ${money(p.credited)} of credit notes`
                : "Invoices without VAT and AIT"
            }
            amount={p.revenue}
            share={p.revenue > 0 ? 1 : 0}
            colour={colours.sales}
            strong
          />
          {cost(
            "What the goods cost",
            p.creditedGoods
              ? `With import costs, less ${money(p.creditedGoods)} for goods on credit notes`
              : "Purchase price with import costs",
            p.goods,
          )}
          <SumRow
            label="Profit on goods"
            note={`${percent(marginOf(p.gross, p.revenue))} of sales`}
            amount={p.gross}
            share={p.gross > 0 ? share(p.gross) : 0}
            colour={colours.profit}
            strong
          />
          {p.deals.map((c) =>
            cost(c.label, "Spent on sales orders", c.amount, `d-${c.label}`),
          )}
          {p.running.map((c) =>
            cost(c.label, "Running cost", c.amount, `r-${c.label}`),
          )}
          {p.bank
            ? cost("Bank charges", "On customer payments and transfers", p.bank)
            : null}
          {p.exchange
            ? cost(
                p.exchange > 0 ? "Exchange loss" : "Exchange gain",
                "When a supplier paid money back",
                p.exchange,
              )
            : null}
          {p.stock
            ? cost(
                "Stock damaged, lost, used or sent back",
                "At average cost",
                p.stock,
              )
            : null}
          {p.income ? (
            <SumRow
              label="Other income"
              note="Bank interest and other money that isn't a sale"
              amount={p.income}
              share={share(p.income)}
              colour={colours.profit}
            />
          ) : null}
          <SumRow
            label={p.net < 0 ? "Loss" : "Profit"}
            note={`${percent(marginOf(p.net, p.revenue))} of sales, before income tax`}
            amount={p.net}
            share={p.net > 0 ? share(p.net) : 0}
            colour={colours.profit}
            total
          />
        </dl>
        {imports ? (
          <p className="px-3 pt-3 pb-2 text-[13px] text-muted-foreground">
            {money(imports)} of import costs were recorded in this period.
            They&apos;re part of what those goods cost, and count when the goods
            are sold.
          </p>
        ) : null}
      </Panel>

      <ListCard>
        <ListToolbar>
          <div className="px-3">
            <h2 className="font-heading text-base font-semibold">
              Profit on each invoice
            </h2>
            <p className="text-[13px] text-muted-foreground">
              Sales less what the goods cost, before other expenses
            </p>
          </div>
          <FilterMenu
            label="Newest first"
            options={orders.map((o) => ({
              label: o.label,
              href: hrefWith("/admin/reports/profit", {
                ...period.query,
                sort: o.sign ? o.key : undefined,
              }),
              current: o === sort,
            }))}
          />
        </ListToolbar>
        {listed.length ? (
          <div className="@container border-t border-border/60 p-2">
            <ul>
              {listed.slice(0, SHOWN).map((s) => {
                const profit = earned(s);
                const margin = marginOf(profit, s.revenue);
                const missing = s.lines.some((l) => l.unknown > 0);
                const href = s.creditOf
                  ? `/admin/credit-notes/${s.id}`
                  : `/admin/invoices/${s.id}`;
                return (
                  <ListLine
                    key={s.id}
                    href={href}
                    title={s.customer}
                    {...(s.creditOf
                      ? { label: "Credit note", tone: "gray" }
                      : missing
                        ? { label: "Cost missing", tone: "amber" }
                        : {
                            label: `${percent(margin)} margin`,
                            tone:
                              profit < 0
                                ? "red"
                                : (margin ?? 0) < 10
                                  ? "amber"
                                  : "green",
                          })}
                    detail={`${s.number} · sold for ${money(s.revenue)} · goods cost ${money(s.cost)}${missing ? " so far" : ""}`}
                    amount={money(profit)}
                    when={formatDay(s.day)}
                  >
                    <LineStep
                      href={href}
                      label={s.creditOf ? "Open credit note" : "Open invoice"}
                      title={s.number}
                    />
                  </ListLine>
                );
              })}
            </ul>
            {listed.length > SHOWN ? (
              <p className="px-3 py-2.5 text-[13px] text-muted-foreground">
                {SHOWN} of {listed.length}. The Excel file has them all.
              </p>
            ) : null}
          </div>
        ) : (
          <EmptyState
            title="No invoices in this period"
            text="Profit is worked out from sent invoices, purchases and expenses."
          />
        )}
      </ListCard>
    </ReportFrame>
  );
}

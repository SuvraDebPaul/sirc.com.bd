// src/app/(dashboard)/admin/reports/sales/page.tsx
// What was invoiced in a period: by month (with the VAT and AIT charged), customer, item and salesperson.

import type { Metadata } from "next";
import { Suspense } from "react";
import {
  BarRows,
  money,
  percent,
  ReportFrame,
} from "@/components/admin/accounts/report-parts";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  FigureBox,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { EmptyState } from "@/components/admin/shared/lists/list-page";
import { Panel } from "@/components/admin/shared/page/panel";
import { card } from "@/components/admin/shared/styles";
import { figuresBefore } from "@/lib/admin/accounts/balances";
import { salesBetween } from "@/lib/admin/accounts/reports";
import { requireAdmin } from "@/lib/auth/session";
import { groupItems, groupSales, marginOf } from "@/lib/reports/figures";
import { monthLabel, readPeriod } from "@/lib/reports/period";
import { one } from "@/lib/search-params";
import { plural } from "@/lib/todo/todo";

export const metadata: Metadata = { title: "Sales report" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Rows shown on the page; the download has everything. */
const SHOWN = 25;

export default function SalesReportPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <SalesReportView {...props} />
    </Suspense>
  );
}

async function SalesReportView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const [sales, before] = await Promise.all([
    salesBetween(period.from, period.to),
    figuresBefore(period),
  ]);
  const sum = (k: "revenue" | "vat" | "ait" | "total" | "cost") =>
    sales.reduce((n, s) => n + s[k], 0);
  const months = groupSales(sales, (s) => ({
    key: s.day.slice(0, 7),
    label: monthLabel(s.day.slice(0, 7)),
  })).sort((a, b) => a.key.localeCompare(b.key));
  const customers = groupSales(sales, (s) => ({
    key: s.customerId,
    label: s.customer,
  }));
  const people = groupSales(sales, (s) => ({
    key: s.salesperson,
    label: s.salesperson,
  }));
  const items = groupItems(sales);
  const revenue = sum("revenue");
  const count = sales.filter((s) => !s.creditOf).length;
  const credited = -sales.reduce((n, s) => n + (s.creditOf ? s.revenue : 0), 0);

  const bySales = [...customers].filter((c) => c.revenue > 0);
  const top = bySales[0]?.revenue ?? 0;
  const next = bySales.slice(1, 5).reduce((n, c) => n + c.revenue, 0);
  const others = bySales.slice(5).reduce((n, c) => n + c.revenue, 0);
  const of = (n: number) => percent(marginOf(n, revenue));
  const group = (rows: typeof customers, href?: string) => (
    <BarRows
      rows={rows.slice(0, SHOWN).map((r) => ({
        key: r.key,
        label: r.label,
        href: href && `${href}/${r.key}`,
        amount: money(r.revenue),
        size: r.revenue,
        note: `${plural(r.invoices, "invoice")} · ${of(r.revenue)} of sales`,
      }))}
      rest={rows.length > SHOWN ? restText(rows.length) : undefined}
    />
  );

  return (
    <ReportFrame
      report="sales"
      title="Sales"
      description={`Invoices dated ${period.label}`}
      period={period}
    >
      {sales.length ? (
        <>
          <FigureRow>
            <SplitCard
              label="Sales, without VAT and AIT"
              count={revenue}
              figure={money(revenue)}
              what={
                before
                  ? `${money(before.revenue)} ${before.name}`
                  : `on ${plural(count, "invoice")}`
              }
              parts={
                bySales.length > 5
                  ? [
                      {
                        n: top,
                        show: of(top),
                        text: "biggest customer",
                        colour: "bg-[#f47230]",
                      },
                      {
                        n: next,
                        show: of(next),
                        text: "next four",
                        colour: "bg-white/65",
                      },
                      {
                        n: others,
                        show: of(others),
                        text: "the rest",
                        colour: "bg-white/30",
                      },
                    ]
                  : []
              }
            />
            <FigureBox
              label="Average invoice"
              value={
                count ? money(Math.round((revenue + credited) / count)) : "—"
              }
              empty={!count}
            >
              {plural(count, "invoice")}
              {credited ? `, before ${money(credited)} of credit notes` : ""}
            </FigureBox>
            <FigureBox
              label="VAT charged"
              value={money(sum("vat"))}
              empty={!sum("vat")}
            >
              On top of the sales
            </FigureBox>
            <FigureBox
              label="AIT charged"
              value={money(sum("ait"))}
              empty={!sum("ait")}
            >
              On top of the sales
            </FigureBox>
          </FigureRow>

          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Panel title="By month" bodyClassName="p-0">
              <BarRows
                show={12}
                rows={months.map((m) => ({
                  key: m.key,
                  label: m.label,
                  amount: money(m.revenue),
                  size: m.revenue,
                  note: [
                    plural(m.invoices, "invoice"),
                    m.vat && `VAT ${money(m.vat)}`,
                    m.ait && `AIT ${money(m.ait)}`,
                    m.vat || m.ait ? `${money(m.total)} in all` : null,
                  ]
                    .filter(Boolean)
                    .join(" · "),
                }))}
              />
            </Panel>
            <Panel title="By customer" bodyClassName="p-0">
              {group(customers, "/admin/customers")}
            </Panel>
            <Panel
              title="By item"
              description="After discounts, before delivery charges and rounding."
              bodyClassName="p-0"
            >
              <BarRows
                rows={items.slice(0, SHOWN).map((i) => ({
                  key: i.key,
                  label: i.name,
                  href: i.productId ? `/admin/products/${i.productId}` : null,
                  amount: money(i.revenue),
                  size: i.revenue,
                  warn: i.unknown > 0,
                  note: `${plural(i.units, "unit")} · ${
                    i.unknown
                      ? i.cost > 0
                        ? `cost ${money(i.cost)}, part missing`
                        : "cost not known"
                      : `${money(i.revenue - i.cost)} profit`
                  }`,
                }))}
                rest={items.length > SHOWN ? restText(items.length) : undefined}
              />
            </Panel>
            <Panel
              title="By salesperson"
              description="Whoever signs the invoice."
              bodyClassName="p-0"
            >
              {group(people)}
            </Panel>
          </div>
        </>
      ) : (
        <div className={card}>
          <EmptyState
            title="No invoices in this period"
            text="Sales are counted from invoices once they're sent. Drafts and void invoices don't count."
          />
        </div>
      )}
    </ReportFrame>
  );
}

const restText = (n: number) =>
  `The biggest ${SHOWN} of ${n}. The Excel file has them all.`;

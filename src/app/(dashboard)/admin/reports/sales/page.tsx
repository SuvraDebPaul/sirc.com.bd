// src/app/(dashboard)/admin/reports/sales/page.tsx
// What was invoiced in a period: by month (with the VAT and AIT charged), customer, item and salesperson.
import { ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  Figures,
  Heading,
  money,
  percent,
  ReportFrame,
  totalRow,
} from "@/components/admin/report-parts";
import { EmptyState, TableFrame } from "@/components/admin/ui";
import { salesBetween } from "@/lib/admin/reports";
import { requireAdmin } from "@/lib/auth/session";
import { groupItems, groupSales, marginOf } from "@/lib/reports/figures";
import { monthLabel, readPeriod } from "@/lib/reports/period";

export const metadata: Metadata = { title: "Sales report" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Rows shown on the page; the download has everything. */
const SHOWN = 25;

export default function SalesReportPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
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
  const sales = await salesBetween(period.from, period.to);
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

  return (
    <ReportFrame
      report="sales"
      title="Sales"
      description={`Invoices dated ${period.label}`}
      period={period}
    >
      {sales.length ? (
        <>
          <Figures
            label="Sales"
            items={[
              {
                label: "Sales",
                value: money(revenue),
                note: `${count} invoice${count === 1 ? "" : "s"}, without VAT and AIT${credited ? `, after ${money(credited)} of credit notes` : ""}`,
              },
              { label: "VAT charged", value: money(sum("vat")) },
              { label: "AIT charged", value: money(sum("ait")) },
              {
                label: "Average invoice",
                value: count
                  ? money(Math.round((revenue + credited) / count))
                  : "—",
              },
            ]}
          />
          <div>
            <Heading title="By month" />
            <TableFrame>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col" className="text-right">
                    Invoices
                  </th>
                  <th scope="col" className="text-right">
                    Sales
                  </th>
                  <th scope="col" className="text-right">
                    VAT
                  </th>
                  <th scope="col" className="text-right">
                    AIT
                  </th>
                  <th scope="col" className="text-right">
                    Invoiced
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {months.map((m) => (
                  <tr key={m.key}>
                    <td className="font-medium">{m.label}</td>
                    <td className="text-right">{m.invoices}</td>
                    <td className="text-right font-semibold">
                      {money(m.revenue)}
                    </td>
                    <td className="text-right">{money(m.vat)}</td>
                    <td className="text-right">{money(m.ait)}</td>
                    <td className="text-right">{money(m.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className={totalRow}>
                <tr>
                  <th scope="row">Total</th>
                  <td className="text-right">{count}</td>
                  <td className="text-right">{money(revenue)}</td>
                  <td className="text-right">{money(sum("vat"))}</td>
                  <td className="text-right">{money(sum("ait"))}</td>
                  <td className="text-right">{money(sum("total"))}</td>
                </tr>
              </tfoot>
            </TableFrame>
          </div>
          <div>
            <Heading
              title="By customer"
              note={
                customers.length > SHOWN
                  ? `The biggest ${SHOWN} of ${customers.length}. The Excel file has them all.`
                  : undefined
              }
            />
            <Groups
              rows={customers.slice(0, SHOWN)}
              first="Customer"
              total={revenue}
              href="/admin/customers"
            />
          </div>
          <div>
            <Heading
              title="By item"
              note={`After discounts, before delivery charges and rounding.${items.length > SHOWN ? ` The biggest ${SHOWN} of ${items.length}. The Excel file has them all.` : ""}`}
            />
            <TableFrame>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col" className="text-right">
                    Units
                  </th>
                  <th scope="col" className="text-right">
                    Sales
                  </th>
                  <th scope="col" className="text-right">
                    Cost
                  </th>
                  <th scope="col" className="text-right">
                    Profit
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {items.slice(0, SHOWN).map((i) => (
                  <tr key={i.key}>
                    <td className="max-w-md">
                      {i.productId ? (
                        <Link
                          href={`/admin/products/${i.productId}`}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {i.name}
                        </Link>
                      ) : (
                        <span className="font-medium">{i.name}</span>
                      )}
                    </td>
                    <td className="text-right">
                      {i.units.toLocaleString("en-US")}
                    </td>
                    <td className="text-right font-semibold">
                      {money(i.revenue)}
                    </td>
                    <td className="text-right">
                      {i.unknown ? (
                        <span className="text-xs text-amber-700">
                          {i.cost > 0
                            ? `${money(i.cost)}, part missing`
                            : "Not known"}
                        </span>
                      ) : (
                        money(i.cost)
                      )}
                    </td>
                    <td className="text-right">
                      {i.unknown ? "—" : money(i.revenue - i.cost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableFrame>
          </div>
          <div>
            <Heading title="By salesperson" note="Whoever signs the invoice." />
            <Groups rows={people} first="Salesperson" total={revenue} />
          </div>
        </>
      ) : (
        <EmptyState
          icon={ReceiptText}
          title="No invoices in this period"
          text="Sales are counted from invoices once they're sent. Drafts and void invoices don't count."
        />
      )}
    </ReportFrame>
  );
}

function Groups({
  rows,
  first,
  total,
  href,
}: {
  rows: ReturnType<typeof groupSales>;
  first: string;
  total: number;
  href?: string;
}) {
  return (
    <TableFrame>
      <thead>
        <tr>
          <th scope="col">{first}</th>
          <th scope="col" className="text-right">
            Invoices
          </th>
          <th scope="col" className="text-right">
            Sales
          </th>
          <th scope="col" className="text-right">
            Share
          </th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((r) => (
          <tr key={r.key}>
            <td className="font-medium">
              {href ? (
                <Link
                  href={`${href}/${r.key}`}
                  className="hover:text-primary hover:underline"
                >
                  {r.label}
                </Link>
              ) : (
                r.label
              )}
            </td>
            <td className="text-right">{r.invoices}</td>
            <td className="text-right font-semibold">{money(r.revenue)}</td>
            <td className="text-right text-muted-foreground">
              {percent(marginOf(r.revenue, total))}
            </td>
          </tr>
        ))}
      </tbody>
    </TableFrame>
  );
}

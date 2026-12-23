// src/app/(dashboard)/admin/reports/receivables/page.tsx
// Who owes us, how late it is, and which invoices to collect.
import { HandCoins } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  AgeingTable,
  Figures,
  Heading,
  money,
  ReportFrame,
} from "@/components/admin/report-parts";
import { EmptyState, TableFrame } from "@/components/admin/ui";
import { receivables } from "@/lib/admin/reports";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/quotations/dates";
import { daysLate } from "@/lib/reports/figures";
import { readPeriod } from "@/lib/reports/period";

export const metadata: Metadata = { title: "Customers owe" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Rows shown on the page; the download has everything. */
const SHOWN = 100;

export default function ReceivablesPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <ReceivablesView {...props} />
    </Suspense>
  );
}

async function ReceivablesView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const data = await receivables();

  return (
    <ReportFrame
      report="receivables"
      title="Customers owe"
      description={`Unpaid invoices as of today, ${formatDay(data.today)}`}
      period={period}
      dated={false}
    >
      <Figures
        label="Customers owe"
        items={[
          {
            label: "Customers owe you",
            value: money(data.total),
            note: `${data.items.length} unpaid invoice${data.items.length === 1 ? "" : "s"}`,
          },
          {
            label: "Late",
            value: money(data.late),
            note: "Past the due date",
            tone: data.late ? "warn" : undefined,
          },
          { label: "Due within 7 days", value: money(data.soon) },
          {
            label: "Advances you hold",
            value: money(data.advance),
            note: "Paid by customers, not used on an invoice",
          },
        ]}
      />
      {data.rows.length ? (
        <div>
          <Heading
            title="By customer"
            note="Columns show days past the due date."
          />
          <AgeingTable
            data={data}
            party="Customer"
            partyHref="/admin/customers"
            advanceLabel="Advance"
          />
        </div>
      ) : (
        <EmptyState
          icon={HandCoins}
          title="No customer owes you money"
          text="Sent invoices show here until they are paid in full."
        />
      )}
      {data.items.length ? (
        <div>
          <Heading
            title="Invoices to collect"
            note="The oldest due date first."
          />
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Customer</th>
                <th scope="col">Due</th>
                <th scope="col" className="text-right">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.slice(0, SHOWN).map((i) => {
                const late = daysLate(i.due, data.today);
                return (
                  <tr key={i.id} className="relative">
                    <td>
                      <Link
                        href={`/admin/invoices/${i.id}`}
                        className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                      >
                        {i.number}
                      </Link>
                      <span className="block text-xs whitespace-nowrap text-muted-foreground">
                        {formatDay(i.day)}
                      </span>
                    </td>
                    <td>
                      <span className="font-medium">{i.party}</span>
                      <span className="block text-xs text-muted-foreground">
                        {i.phone}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      {i.due ? formatDay(i.due) : "No date"}
                      {late ? (
                        <span className="block text-xs font-medium text-destructive">
                          {late} day{late === 1 ? "" : "s"} late
                        </span>
                      ) : null}
                    </td>
                    <td className="text-right font-semibold whitespace-nowrap tabular-nums">
                      {money(i.balance)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableFrame>
          {data.items.length > SHOWN ? (
            <p className="mt-3 text-sm text-muted-foreground">
              The first {SHOWN} of {data.items.length}. The Excel file has them
              all.
            </p>
          ) : null}
        </div>
      ) : null}
    </ReportFrame>
  );
}

// src/app/(dashboard)/admin/reports/payables/page.tsx
// What we owe suppliers, how late it is, and which bills to pay.
import { Landmark } from "lucide-react";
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
import { payables } from "@/lib/admin/reports";
import { requireAdmin } from "@/lib/auth/session";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import { daysLate } from "@/lib/reports/figures";
import { readPeriod } from "@/lib/reports/period";

export const metadata: Metadata = { title: "Bills to pay" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Rows shown on the page; the download has everything. */
const SHOWN = 100;

export default function PayablesPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <PayablesView {...props} />
    </Suspense>
  );
}

async function PayablesView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const data = await payables();

  return (
    <ReportFrame
      report="payables"
      title="Bills to pay"
      description={`Suppliers' unpaid bills as of today, ${formatDay(data.today)}`}
      period={period}
      dated={false}
    >
      <Figures
        label="Bills to pay"
        items={[
          {
            label: "You owe suppliers",
            value: money(data.total),
            note: `${data.items.length} unpaid bill${data.items.length === 1 ? "" : "s"}`,
          },
          {
            label: "Late",
            value: money(data.late),
            note: "Past the due date",
            tone: data.late ? "warn" : undefined,
          },
          { label: "Due within 7 days", value: money(data.soon) },
          {
            label: "Advances paid",
            value: money(data.advance),
            note: "For goods or bills not here yet",
          },
        ]}
      />
      {data.rows.length ? (
        <div>
          <Heading
            title="By supplier"
            note="Columns show days past the due date, in taka."
          />
          <AgeingTable
            data={data}
            party="Supplier"
            partyHref="/admin/suppliers"
            advanceLabel="Advance"
          />
        </div>
      ) : (
        <EmptyState
          icon={Landmark}
          title="No bills to pay"
          text="Purchases show here once the goods or the bill arrive, until they are paid in full."
        />
      )}
      {data.items.length ? (
        <div>
          <Heading title="Bills" note="The oldest due date first." />
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Purchase</th>
                <th scope="col">Supplier</th>
                <th scope="col">Due</th>
                <th scope="col" className="text-right">
                  To pay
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
                        href={`/admin/purchases/${i.id}`}
                        className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                      >
                        {i.number}
                      </Link>
                      <span className="block text-xs whitespace-nowrap text-muted-foreground">
                        {i.bill ? `Bill ${i.bill}, ` : ""}
                        {formatDay(i.day)}
                      </span>
                    </td>
                    <td>
                      <span className="font-medium">{i.party}</span>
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
                      {i.currency !== TAKA ? (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {formatMoney(i.foreign, i.currency)}
                        </span>
                      ) : null}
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

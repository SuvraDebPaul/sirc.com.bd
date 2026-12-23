// src/app/(dashboard)/admin/money/[id]/page.tsx
// One account's statement: everything in and out with the balance after each, to check
// against the bank's own. "none" lists what was recorded without an account. Admins only.
import { ArrowLeftRight, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  Figures,
  money,
  PeriodPicker,
  totalRow,
} from "@/components/admin/report-parts";
import { btn } from "@/components/admin/styles";
import {
  EmptyState,
  hrefWith,
  PageHeader,
  TableFrame,
} from "@/components/admin/ui";
import { accountStatement, NO_ACCOUNT } from "@/lib/admin/money";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/quotations/dates";
import { readPeriod } from "@/lib/reports/period";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Account statement" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Rows shown on the page, the latest ones; the download has everything. */
const SHOWN = 200;

export default function StatementPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <StatementView {...props} />
    </Suspense>
  );
}

async function StatementView({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const s = await accountStatement(id, period.from, period.to);
  if (!s) notFound();
  const loose = id === NO_ACCOUNT;
  const hidden = Math.max(0, s.rows.length - SHOWN);
  const shown = s.rows.slice(hidden);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        back={{ href: "/admin/money", label: "Money accounts" }}
        title={s.name}
        description={
          loose
            ? "Open each one and pick the account it went through."
            : (s.details ?? "Compare it with the bank statement or cash box.")
        }
        actions={
          <a
            href={hrefWith("/admin/reports/export", {
              report: "account",
              account: id,
              ...period.query,
            })}
            download
            className={btn}
          >
            <Download className="size-4" aria-hidden="true" />
            Download for Excel
          </a>
        }
      />
      <PeriodPicker here={`/admin/money/${id}`} period={period} />
      <div className="space-y-6">
        <Figures
          label="This period"
          items={[
            {
              label: "At the start",
              value: money(s.opening),
              note: formatDay(s.from),
            },
            { label: "In", value: money(s.in) },
            { label: "Out", value: money(s.out) },
            {
              label: "At the end",
              value: money(s.closing),
              note: formatDay(s.to),
              tone: s.closing < 0 && !loose ? "bad" : undefined,
            },
          ]}
        />
        {shown.length ? (
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">What</th>
                <th scope="col" className="text-right">
                  In
                </th>
                <th scope="col" className="text-right">
                  Out
                </th>
                <th scope="col" className="text-right">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {shown.map((r) => (
                <tr key={r.key} className="relative">
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDay(r.day)}
                  </td>
                  <td>
                    <Link
                      href={r.href}
                      className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                    >
                      {r.label}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {r.detail}
                    </span>
                  </td>
                  <td className="text-right whitespace-nowrap">
                    {r.amount > 0 ? money(r.amount) : ""}
                  </td>
                  <td className="text-right whitespace-nowrap">
                    {r.amount < 0 ? money(-r.amount) : ""}
                  </td>
                  <td
                    className={cn(
                      "text-right font-medium whitespace-nowrap",
                      r.balance < 0 && !loose && "text-destructive",
                    )}
                  >
                    {money(r.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className={totalRow}>
              <tr>
                <th scope="row" colSpan={2}>
                  Total
                </th>
                <td className="text-right whitespace-nowrap">{money(s.in)}</td>
                <td className="text-right whitespace-nowrap">{money(s.out)}</td>
                <td className="text-right whitespace-nowrap">
                  {money(s.closing)}
                </td>
              </tr>
            </tfoot>
          </TableFrame>
        ) : (
          <EmptyState
            icon={ArrowLeftRight}
            title="Nothing in this period"
            text="No payment, expense or transfer went through it."
          />
        )}
        {hidden ? (
          <p className="text-sm text-muted-foreground">
            The latest {SHOWN} of {s.rows.length}. The Excel file has them all.
          </p>
        ) : null}
      </div>
    </div>
  );
}

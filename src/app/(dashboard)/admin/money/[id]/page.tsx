// src/app/(dashboard)/admin/money/[id]/page.tsx
// One account's statement: everything in and out with the balance after each, to check
// against the bank's own. "none" lists what was recorded without an account. Admins only.

import { ArrowLeftRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  accountKind,
  StatementDays,
} from "@/components/admin/accounts/money-list";
import {
  ExcelLink,
  money,
  PeriodPicker,
} from "@/components/admin/accounts/report-parts";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  EmptyState,
  hrefWith,
  ListCard,
} from "@/components/admin/shared/lists/list-page";
import { Pill } from "@/components/admin/shared/page/badges";
import {
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { NO_ACCOUNT } from "@/lib/admin/accounts/balances";
import { accountStatement } from "@/lib/admin/accounts/money";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/dates";
import { readPeriod } from "@/lib/reports/period";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Account statement" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Rows shown on the page, the latest ones; the download has everything. */
const SHOWN = 200;

export default function StatementPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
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

  return (
    <div className="mx-auto max-w-[88rem]">
      <RecordHero
        back={{ href: "/admin/money", label: "Money accounts" }}
        title={s.name}
        badge={
          loose ? (
            <Pill tone="amber">Pick an account</Pill>
          ) : s.isActive ? (
            <Pill tone="green">In use</Pill>
          ) : (
            <Pill tone="gray">Off</Pill>
          )
        }
        description={
          loose
            ? "Open each one and pick the account it went through."
            : [s.kind && accountKind[s.kind], s.details]
                .filter(Boolean)
                .join(" · ")
        }
        actions={
          <>
            <ExcelLink
              href={hrefWith("/admin/reports/export", {
                report: "account",
                account: id,
                ...period.query,
              })}
              className={heroButton}
            />
            {loose || !s.isActive ? null : (
              <Link
                href={`/admin/money/moves/new?account=${id}`}
                className={heroPrimary}
              >
                <ArrowLeftRight className="size-4" aria-hidden="true" />
                Transfer
              </Link>
            )}
          </>
        }
        facts={[
          {
            label: `At the start, ${formatDay(s.from)}`,
            value: money(s.opening),
          },
          { label: "In", value: money(s.in) },
          { label: "Out", value: money(s.out) },
          { label: `At the end, ${formatDay(s.to)}`, value: money(s.closing) },
        ]}
      />
      <ListCard>
        <div className="p-3">
          <PeriodPicker here={`/admin/money/${id}`} period={period} />
        </div>
        {s.rows.length ? (
          <StatementDays rows={s.rows.slice(hidden)} loose={loose} />
        ) : (
          <EmptyState
            title="Nothing in this period"
            text="No payment, expense or transfer went through it."
          />
        )}
        {hidden ? (
          <p className="border-t border-border/60 px-5 py-3 text-sm text-muted-foreground">
            The latest {SHOWN} of {s.rows.length}. The Excel file has them all.
          </p>
        ) : null}
      </ListCard>
    </div>
  );
}

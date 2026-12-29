// src/app/(dashboard)/admin/money/page.tsx
// What's in each bank, cash and wallet account now, and the money movements that aren't a
// payment, a bill or an expense. Admins only.

import { ArrowLeftRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AccountCards,
  MoneyFigures,
  MoveLines,
} from "@/components/admin/accounts/money-list";
import { money, Notice } from "@/components/admin/accounts/report-parts";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { FilterMenu } from "@/components/admin/shared/lists/filter-menu";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
  Pagination,
} from "@/components/admin/shared/lists/list-page";
import {
  btn,
  card,
  primary,
  successNotice,
} from "@/components/admin/shared/styles";
import {
  accountBalances,
  moneyMoves,
  NO_ACCOUNT,
} from "@/lib/admin/accounts/balances";
import { listMoneyMoves } from "@/lib/admin/accounts/money";
import { moveInfo, moveKinds } from "@/lib/admin/accounts/moves";
import { requireAdmin } from "@/lib/auth/session";
import { dhakaToday } from "@/lib/dates";
import { monthStart } from "@/lib/reports/period";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Money accounts" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function MoneyPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <MoneyView {...props} />
    </Suspense>
  );
}

async function MoneyView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const today = dhakaToday();
  const [data, month, moves] = await Promise.all([
    accountBalances(),
    moneyMoves(monthStart(today.slice(0, 7)), today),
    listMoneyMoves({ kind: one(sp.kind), page: one(sp.page) }),
  ]);
  const saved = sp.saved
    ? "Saved."
    : sp.deleted
      ? "Record deleted."
      : sp.started
        ? "Opening balances saved."
        : null;
  // Only kinds in use, so there aren't ten choices
  const kinds = moveKinds.filter((k) => moves.counts[k] || k === moves.kind);

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Money accounts</h1>
      {saved ? <p className={successNotice}>{saved}</p> : null}
      <div className="mb-5 space-y-3 empty:hidden">
        {data.start ? null : (
          <Notice>
            <p>
              <span className="font-semibold">
                These aren&apos;t real balances yet.
              </span>{" "}
              They only add up what&apos;s recorded here.{" "}
              <Link href="/admin/money/start">Enter the opening balances</Link>{" "}
              to begin.
            </p>
          </Notice>
        )}
        {data.unplaced ? (
          <Notice>
            <p>
              <span className="font-semibold">
                Some money has no account chosen:
              </span>{" "}
              {money(data.unplaced.in)} in and {money(data.unplaced.out)} out,
              so the accounts below may not match the bank.{" "}
              <Link href={`/admin/money/${NO_ACCOUNT}`}>See them</Link> and pick
              the account on each.
            </p>
          </Notice>
        ) : null}
      </div>
      <MoneyFigures data={data} month={month} />
      {data.accounts.length ? (
        <AccountCards data={data} month={month} />
      ) : (
        <div className={cn(card, "mb-5")}>
          <EmptyState
            title="No accounts yet"
            text="Add your bank, cash and bKash accounts in Settings, under Money & expenses."
            action={
              <Link href="/admin/settings#money" className={primary}>
                Open settings
              </Link>
            }
          />
        </div>
      )}

      <ListCard>
        <ListToolbar>
          <div className="px-3">
            <h2 className="font-heading text-base font-semibold">
              Transfers and other money
            </h2>
            <p className="text-[13px] text-muted-foreground">
              Everything besides payments and expenses
            </p>
          </div>
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            {kinds.length ? (
              <FilterMenu
                label="Every kind"
                options={[undefined, ...kinds].map((k) => ({
                  label: k ? moveInfo[k].short : "Every kind",
                  href: hrefWith("/admin/money", { kind: k }),
                  current: k === moves.kind,
                }))}
              />
            ) : null}
            <Link
              href="/admin/money/moves/new?kind=OWNER_IN"
              className={cn(btn, "h-10 shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Record other money
            </Link>
            <Link
              href="/admin/money/moves/new"
              className={cn(primary, "shrink-0")}
            >
              <ArrowLeftRight className="size-4" aria-hidden="true" />
              Transfer
            </Link>
          </div>
        </ListToolbar>
        {moves.rows.length ? (
          <MoveLines rows={moves.rows} today={today} />
        ) : (
          <EmptyState
            title="Nothing recorded yet"
            text="Record cash put in the bank, your own money put in or taken out, loans, VAT paid, and equipment."
          />
        )}
        <Pagination
          base="/admin/money"
          page={moves.page}
          pages={moves.pages}
          total={moves.total}
          query={{ kind: moves.kind }}
        />
      </ListCard>
    </div>
  );
}

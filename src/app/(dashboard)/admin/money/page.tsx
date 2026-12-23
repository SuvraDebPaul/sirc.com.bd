// src/app/(dashboard)/admin/money/page.tsx
// What's in each bank, cash and wallet account now, and the money movements that aren't a
// payment, a bill or an expense. Admins only.
import {
  ArrowLeftRight,
  Banknote,
  Landmark,
  Plus,
  Smartphone,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  Heading,
  money,
  Notice,
  totalRow,
} from "@/components/admin/report-parts";
import { btn, primary, successNotice } from "@/components/admin/styles";
import {
  EmptyState,
  PageHeader,
  Pagination,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { accountBalances, listMoneyMoves, NO_ACCOUNT } from "@/lib/admin/money";
import { requireAdmin } from "@/lib/auth/session";
import { type MoveKind, moveInfo, moveKinds } from "@/lib/money/moves";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Money accounts" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const icons = { CASH: Banknote, BANK: Landmark, MOBILE: Smartphone };
const names = Object.fromEntries(
  moveKinds.map((k) => [k, moveInfo[k].label]),
) as Record<MoveKind, string>;

export default function MoneyPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <MoneyView {...props} />
    </Suspense>
  );
}

async function MoneyView({ searchParams }: Props) {
  const sp = await searchParams;
  await requireAdmin();
  const [data, moves] = await Promise.all([
    accountBalances(),
    listMoneyMoves({ kind: one(sp.kind), page: one(sp.page) }),
  ]);
  const saved = sp.saved
    ? "Saved."
    : sp.deleted
      ? "Record deleted."
      : sp.started
        ? "Opening balances saved."
        : null;
  // Accounts switched off only matter while there's money in them
  const accounts = data.accounts.filter((a) => a.isActive || a.balance);
  // Only kinds in use, so there aren't ten empty tabs
  const kinds = moveKinds.filter((k) => moves.counts[k] || k === moves.kind);

  return (
    <div className="mx-auto max-w-6xl">
      {saved ? <p className={successNotice}>{saved}</p> : null}
      <PageHeader
        section="/admin/money"
        title="Money accounts"
        description={
          data.start
            ? `What should be in each account today, counted from ${formatDay(data.start)}.`
            : "What should be in each account today."
        }
        actions={
          <>
            <Link href="/admin/money/start" className={btn}>
              Opening balances
            </Link>
            <Link href="/admin/money/moves/new?kind=OWNER_IN" className={btn}>
              <Plus className="size-4" aria-hidden="true" />
              Record other money
            </Link>
            <Link href="/admin/money/moves/new" className={primary}>
              <ArrowLeftRight className="size-4" aria-hidden="true" />
              Transfer
            </Link>
          </>
        }
      />
      <div className="space-y-6">
        {data.start ? null : (
          <Notice>
            <p>
              <span className="font-semibold">
                These aren&apos;t real balances yet.
              </span>{" "}
              They only add up what&apos;s recorded here.{" "}
              <Link
                href="/admin/money/start"
                className="font-semibold underline underline-offset-2"
              >
                Enter the opening balances
              </Link>{" "}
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
              <Link
                href={`/admin/money/${NO_ACCOUNT}`}
                className="font-semibold underline underline-offset-2"
              >
                See them
              </Link>{" "}
              and pick the account on each.
            </p>
          </Notice>
        ) : null}

        {accounts.length ? (
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col" className="text-right">
                  Opening
                </th>
                <th scope="col" className="text-right">
                  Since then
                </th>
                <th scope="col" className="text-right">
                  In it now
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {accounts.map((a) => {
                const Icon = icons[a.kind];
                return (
                  <tr key={a.id} className="relative">
                    <td>
                      <span className="flex items-center gap-3">
                        <Icon
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>
                          <Link
                            href={`/admin/money/${a.id}`}
                            className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                          >
                            {a.name}
                          </Link>
                          {a.details || !a.isActive ? (
                            <span className="block text-xs text-muted-foreground">
                              {[a.isActive ? null : "Off", a.details]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </td>
                    <td className="text-right text-muted-foreground">
                      {money(a.opening)}
                    </td>
                    <td className="text-right text-muted-foreground">
                      {money(a.balance - a.opening)}
                    </td>
                    <td
                      className={cn(
                        "text-right font-semibold whitespace-nowrap",
                        a.balance < 0 && "text-destructive",
                      )}
                    >
                      {money(a.balance)}
                    </td>
                  </tr>
                );
              })}
              {data.unplaced ? (
                <tr className="relative">
                  <td>
                    <Link
                      href={`/admin/money/${NO_ACCOUNT}`}
                      className="font-medium text-amber-700 after:absolute after:inset-0 hover:underline"
                    >
                      No account chosen
                    </Link>
                  </td>
                  <td className="text-right text-muted-foreground">—</td>
                  <td className="text-right text-muted-foreground">
                    {money(data.unplaced.net)}
                  </td>
                  <td className="text-right font-semibold whitespace-nowrap">
                    {money(data.unplaced.net)}
                  </td>
                </tr>
              ) : null}
            </tbody>
            <tfoot className={totalRow}>
              <tr>
                <th scope="row">Total</th>
                <td className="text-right">{money(data.opening)}</td>
                <td className="text-right">
                  {money(data.total - data.opening)}
                </td>
                <td className="text-right whitespace-nowrap">
                  {money(data.total)}
                </td>
              </tr>
            </tfoot>
          </TableFrame>
        ) : (
          <EmptyState
            icon={Landmark}
            title="No accounts yet"
            text="Add your bank, cash and bKash accounts in Settings, under Invoices & payments."
            action={
              <Link href="/admin/settings" className={primary}>
                Open settings
              </Link>
            }
          />
        )}

        <div>
          <Heading
            title="Transfers and other money"
            note="Everything that isn't a customer's payment, a supplier's payment or an expense."
          />
          {kinds.length ? (
            <div className="mb-4">
              <StatusTabs
                base="/admin/money"
                statuses={kinds}
                names={names}
                counts={moves.counts}
                current={moves.kind}
              />
            </div>
          ) : null}
          {moves.rows.length ? (
            <TableFrame>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">What</th>
                  <th scope="col">Account</th>
                  <th scope="col" className="text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {moves.rows.map((m) => (
                  <tr key={m.id} className="relative">
                    <td className="whitespace-nowrap text-muted-foreground">
                      {formatDay(m.date)}
                    </td>
                    <td>
                      <Link
                        href={`/admin/money/moves/${m.id}`}
                        className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                      >
                        {moveInfo[m.kind].label}
                      </Link>
                      <span className="block max-w-xs truncate text-xs text-muted-foreground">
                        {[m.party, m.reference, m.notes]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </td>
                    <td>
                      {[m.from?.name, m.to?.name].filter(Boolean).join(" → ") ||
                        "—"}
                    </td>
                    <td className="text-right font-medium whitespace-nowrap tabular-nums">
                      {money(m.amount)}
                      {m.charge ? (
                        <span className="block text-xs font-normal text-muted-foreground">
                          and {money(m.charge)} charge
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableFrame>
          ) : (
            <EmptyState
              icon={ArrowLeftRight}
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
        </div>
      </div>
    </div>
  );
}

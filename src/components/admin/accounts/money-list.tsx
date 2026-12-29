// src/components/admin/accounts/money-list.tsx
// The cards and lines of the money accounts pages. They only draw what they're given.

import Link from "next/link";
import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import {
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { LineStep, ListLine } from "@/components/admin/shared/lists/list-line";
import { card } from "@/components/admin/shared/styles";
import {
  type accountBalances,
  type moneyMoves,
  NO_ACCOUNT,
} from "@/lib/admin/accounts/balances";
import type {
  accountStatement,
  listMoneyMoves,
} from "@/lib/admin/accounts/money";
import { moveInfo } from "@/lib/admin/accounts/moves";
import { moveTone } from "@/lib/admin/shared/labels";
import { dayOf, formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { money, signed } from "./report-parts";

type Balances = Awaited<ReturnType<typeof accountBalances>>;
type Month = Awaited<ReturnType<typeof moneyMoves>>;

export const accountKind = {
  BANK: "Bank account",
  CASH: "Cash",
  MOBILE: "Mobile wallet",
};
const kindParts = [
  { kind: "BANK", text: "in the bank", colour: "bg-[#f47230]" },
  { kind: "CASH", text: "cash", colour: "bg-white/75" },
  { kind: "MOBILE", text: "in wallets", colour: "bg-white/35" },
] as const;

export function MoneyFigures({
  data,
  month,
}: {
  data: Balances;
  month: Month;
}) {
  const parts = kindParts.map((p) => ({
    ...p,
    n: data.accounts
      .filter((a) => a.kind === p.kind)
      .reduce((n, a) => n + a.balance, 0),
  }));
  const out = month.suppliers + month.expenses;
  return (
    <FigureRow>
      <SplitCard
        label="Money in all accounts"
        count={data.total}
        figure={money(data.total)}
        what="now"
        // An overdraft has no length to draw
        parts={
          parts.some((p) => p.n < 0)
            ? []
            : parts.filter((p) => p.n).map((p) => ({ ...p, show: money(p.n) }))
        }
      />
      <FigureLink
        href="/admin/payments?when=month"
        label="In this month"
        value={money(month.received)}
        empty={!month.received}
      >
        From customers
      </FigureLink>
      <FigureLink
        href="/admin/reports?period=this-month"
        label="Out this month"
        value={money(out)}
        empty={!out}
      >
        Suppliers and expenses
      </FigureLink>
      <FigureLink
        href="/admin/money/start"
        label="Opening balances"
        value={data.start ? money(data.opening) : "Not set"}
        empty={!data.start}
      >
        {data.start ? `On ${formatDay(data.start)}` : "Enter them to begin"}
      </FigureLink>
    </FigureRow>
  );
}

export function AccountCards({
  data,
  month,
}: {
  data: Balances;
  month: Month;
}) {
  // Accounts switched off only matter while there's money in them
  const accounts = [
    ...data.accounts
      .filter((a) => a.isActive || a.balance)
      .map((a) => ({
        ...a,
        about: [a.isActive ? null : "Off", accountKind[a.kind], a.details]
          .filter(Boolean)
          .join(" · "),
      })),
    ...(data.unplaced
      ? [
          {
            id: NO_ACCOUNT,
            name: "No account chosen",
            about: "Pick the account on each",
            balance: data.unplaced.net,
          },
        ]
      : []),
  ];
  return (
    <ul className="mb-5 grid gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
      {accounts.map((a) => {
        const loose = a.id === NO_ACCOUNT;
        const change = month.rows.find((r) => r.id === a.id)?.change ?? 0;
        return (
          <li
            key={a.id}
            className={cn(
              card,
              "relative flex min-w-0 flex-col p-5 transition-shadow hover:shadow-[0_1px_2px_rgb(45_15_12/0.06),0_16px_34px_-14px_rgb(45_15_12/0.24)]",
              loose && "bg-amber-50",
            )}
          >
            <Link
              href={`/admin/money/${a.id}`}
              className="truncate font-semibold outline-none after:absolute after:inset-0 after:rounded-[1.125rem] hover:text-primary focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {a.name}
            </Link>
            <span className="truncate text-[13px] text-muted-foreground">
              {a.about}
            </span>
            <span className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3">
              <span
                className={cn(
                  "font-heading text-2xl font-semibold tracking-tight tabular-nums",
                  a.balance < 0 && !loose && "text-destructive",
                )}
              >
                {money(a.balance)}
              </span>
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {change ? (
                  <>
                    <span
                      className={cn(
                        "font-medium",
                        change > 0 && "text-emerald-700",
                      )}
                    >
                      {signed(change)}
                    </span>{" "}
                    this month
                  </>
                ) : (
                  "Same as last month"
                )}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

type Move = Awaited<ReturnType<typeof listMoneyMoves>>["rows"][number];

export const MoveLines = ({ rows, today }: { rows: Move[]; today: string }) => (
  <DayGroups rows={rows} day={(m) => dayOf(m.date)} today={today}>
    {(m) => {
      const info = moveInfo[m.kind];
      const href = `/admin/money/moves/${m.id}`;
      const accounts = [m.from?.name, m.to?.name].filter(Boolean);
      const between = m.kind === "TRANSFER";
      const title = between
        ? accounts.join(" to ") || info.label
        : m.party || info.label;
      return (
        <ListLine
          key={m.id}
          href={href}
          title={title}
          label={info.short}
          tone={moveTone[m.kind]}
          detail={[
            !between &&
              accounts.length > 0 &&
              `${info.from ? "from" : "into"} ${accounts[0]}`,
            m.reference,
            m.charge > 0 && `${money(m.charge)} bank charge`,
          ]
            .filter(Boolean)
            .join(" · ")}
          about={m.notes}
          // A transfer stays in the business, and wear moves no money
          amount={
            info.from === info.to
              ? money(m.amount)
              : signed(info.to ? m.amount : -m.amount)
          }
          when={formatDay(m.date)}
        >
          <LineStep href={href} label="Open" title={title} />
        </ListLine>
      );
    }}
  </DayGroups>
);

type Statement = NonNullable<Awaited<ReturnType<typeof accountStatement>>>;

/** Like a bank's app: the newest day first, each with what was left at its end. */
export function StatementDays({
  rows,
  loose,
}: {
  /** Oldest first. */
  rows: Statement["rows"];
  /** Not a real account, so what's left means nothing. */
  loose: boolean;
}) {
  const days = new Map<string, Statement["rows"]>();
  for (const r of rows.toReversed())
    days.set(r.day, [...(days.get(r.day) ?? []), r]);
  return (
    <div className="border-t border-border/60">
      {[...days].map(([day, list]) => (
        <section
          key={day}
          aria-label={formatDay(day)}
          className="px-2 pt-3.5 pb-2 not-first:border-t not-first:border-border/60"
        >
          <h2 className="flex items-baseline justify-between gap-4 px-3 pb-1 text-[13px]">
            <span className="font-heading text-sm font-semibold">
              {formatDay(day)}
            </span>
            {loose ? null : (
              <span className="text-muted-foreground tabular-nums">
                Left in it{" "}
                <span
                  className={cn(
                    "font-semibold text-foreground",
                    list[0].balance < 0 && "text-destructive",
                  )}
                >
                  {money(list[0].balance)}
                </span>
              </span>
            )}
          </h2>
          <DocRows>
            {list.map((r) => (
              <DocRow key={r.key} href={r.href} title={r.label} note={r.detail}>
                <span
                  className={cn(
                    "font-semibold whitespace-nowrap tabular-nums",
                    r.amount > 0 && "text-emerald-700",
                  )}
                >
                  {signed(r.amount)}
                </span>
              </DocRow>
            ))}
          </DocRows>
        </section>
      ))}
    </div>
  );
}

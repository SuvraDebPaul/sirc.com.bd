// src/components/admin/overview/money-expected.tsx
// Today's money, what should come in, and how the quotations are doing.

import Link from "next/link";
import type { MoneyOverview } from "@/lib/admin/overview/money-overview";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Card, many, money, type Overview } from "./parts";

export function MoneyToday({
  m,
  show = 4,
}: {
  m: MoneyOverview;
  show?: number;
}) {
  const { accounts, owed, owing } = m;
  const debts = [
    {
      label: "Customers owe you",
      href: "/admin/reports/receivables",
      ...owed,
    },
    {
      label: "You owe suppliers",
      href: "/admin/reports/payables",
      ...owing,
    },
  ];
  const most = Math.max(1, owed.total, owing.total);
  return (
    <Card
      title="Money today"
      action={{ href: "/admin/money", label: "Accounts" }}
    >
      <div className="flex flex-1 flex-col gap-5 border-t border-border/60 px-5 py-4">
        {accounts.started ? (
          <div>
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted-foreground">In accounts</span>
              <span className="font-heading text-xl font-semibold tabular-nums">
                {money(accounts.total)}
              </span>
            </p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {accounts.rows.slice(0, show).map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/admin/money/${a.id}`}
                    className="flex justify-between gap-3 rounded outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    <span className="truncate">{a.name}</span>
                    <span className="tabular-nums">{money(a.balance)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            <Link
              href="/admin/money/start"
              className="font-medium text-primary hover:underline"
            >
              Enter your opening balances
            </Link>{" "}
            to see what&apos;s in each account.
          </p>
        )}
        <ul className="space-y-3 border-t border-border/60 pt-4 text-sm">
          {debts.map((d) => (
            <li key={d.label}>
              <Link
                href={d.href}
                className="group block rounded outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <span className="flex justify-between gap-3">
                  <span className="group-hover:text-primary">{d.label}</span>
                  <span className="font-medium tabular-nums">
                    {money(d.total)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted"
                >
                  <span
                    className="bg-destructive"
                    style={{ width: `${(d.late / most) * 100}%` }}
                  />
                  <span
                    className="bg-foreground/25"
                    style={{ width: `${((d.total - d.late) / most) * 100}%` }}
                  />
                </span>
                <span className="mt-1 block text-[13px] text-muted-foreground">
                  {d.late
                    ? `${money(d.late)} overdue`
                    : d.total
                      ? "None overdue"
                      : "Nothing open"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

const shortDay = (day: string) => formatDay(day).replace(/ \d{4}$/, "");

export function MoneyExpected({ m }: { m: MoneyOverview }) {
  const { late, rows, undated, inAccounts } = m.expected;
  const most = Math.max(
    1,
    late.in,
    late.out,
    ...rows.flatMap((r) => [r.in, r.out]),
  );
  const quiet =
    !late.in && !late.out && !undated && rows.every((r) => !r.in && !r.out);
  const lowest = rows.reduce<(typeof rows)[number] | null>(
    (low, r) =>
      r.left !== null &&
      r.left < 0 &&
      (low === null || r.left < (low.left ?? 0))
        ? r
        : low,
    null,
  );
  const amount = (n: number, bar: string) => (
    <td className="w-1/4 px-2 py-2.5 align-top sm:px-3">
      <span
        className={cn("block tabular-nums", !n && "text-muted-foreground/60")}
      >
        {n ? money(n) : "—"}
      </span>
      <span
        aria-hidden="true"
        className={cn("mt-1 block h-1.5 rounded-full", n > 0 && bar)}
        style={{ width: `${(n / most) * 100}%`, minWidth: n > 0 ? 4 : 0 }}
      />
    </td>
  );
  return (
    <Card
      title="Money expected"
      note="Next 30 days, by due date"
      action={{ href: "/admin/reports/receivables", label: "Who owes you" }}
      className="h-full"
    >
      {quiet ? (
        <p className="grid flex-1 place-content-center border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          Nothing falls due in the next 30 days.
        </p>
      ) : (
        <>
          <table className="w-full border-t border-border/60 text-sm">
            <thead>
              <tr className="text-left text-[13px] text-muted-foreground [&>th]:px-2 [&>th]:pt-3 [&>th]:pb-1 [&>th]:font-medium sm:[&>th]:px-3">
                <th scope="col" className="pl-5!">
                  Due
                </th>
                <th scope="col">
                  <span
                    aria-hidden="true"
                    className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-[#257de0]"
                  />
                  Coming in
                </th>
                <th scope="col">
                  <span
                    aria-hidden="true"
                    className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-[#f47230]"
                  />
                  Going out
                </th>
                {inAccounts === null ? null : (
                  <th scope="col" className="pr-5! text-right">
                    Then in accounts
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {late.in || late.out ? (
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pl-5 text-left align-top font-medium text-destructive"
                  >
                    Overdue
                  </th>
                  {amount(late.in, "bg-[#257de0]/45")}
                  {amount(late.out, "bg-[#f47230]")}
                  {inAccounts === null ? null : (
                    <td className="py-2.5 pr-5 pl-2 text-right align-top whitespace-nowrap tabular-nums">
                      {money(inAccounts - late.out)}
                    </td>
                  )}
                </tr>
              ) : null}
              {rows.map((r) => (
                <tr key={r.from}>
                  <th
                    scope="row"
                    className="py-2.5 pl-5 text-left align-top font-medium"
                  >
                    <span className="whitespace-nowrap">
                      {shortDay(r.from)} –
                    </span>{" "}
                    <span className="whitespace-nowrap">{shortDay(r.to)}</span>
                  </th>
                  {amount(r.in, "bg-[#257de0]")}
                  {amount(r.out, "bg-[#f47230]")}
                  {r.left === null ? null : (
                    <td
                      className={cn(
                        "py-2.5 pr-5 pl-2 text-right align-top font-medium whitespace-nowrap tabular-nums",
                        r.left < 0 && "text-destructive",
                      )}
                    >
                      {money(r.left)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-auto space-y-1 border-t border-border/60 px-5 py-3 text-[13px] text-muted-foreground">
            {lowest ? (
              <p className="font-medium text-destructive">
                You could be {money(-(lowest.left ?? 0))} short by{" "}
                {shortDay(lowest.to)}.
              </p>
            ) : null}
            <p>
              Only invoices and bills already entered.
              {late.in && inAccounts !== null
                ? " Overdue customer money isn’t added to the accounts until it arrives."
                : ""}
              {undated ? ` ${money(undated)} of bills have no due date.` : ""}
            </p>
          </div>
        </>
      )}
    </Card>
  );
}

export function QuotationSuccess({ r }: { r: Overview["results"] }) {
  const parts = [
    { label: "Won", ...r.won, colour: "bg-emerald-600" },
    { label: "Lost", ...r.lost, colour: "bg-destructive" },
    { label: "Expired, no answer", ...r.silent, colour: "bg-amber-500" },
    { label: "Still waiting", ...r.waiting, colour: "bg-foreground/25" },
  ];
  const days = r.days === null ? null : Math.round(r.days);
  return (
    <Card
      title="Quotation success"
      note="Last 6 months"
      action={{ href: "/admin/quotations", label: "Quotations" }}
      className="h-full"
    >
      {r.total ? (
        <div className="flex flex-1 flex-col border-t border-border/60 px-5 py-4">
          <p className="flex items-baseline gap-2">
            <span className="font-heading text-[1.75rem] leading-9 font-semibold tracking-tight tabular-nums">
              {r.rate === null ? "—" : `${Math.round(r.rate)}%`}
            </span>
            <span className="text-sm text-muted-foreground">
              {r.rate === null
                ? "No answers yet"
                : `won of ${many(r.answered, "answered quotation")}`}
            </span>
          </p>
          <span
            aria-hidden="true"
            className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full"
          >
            {parts.map((p) =>
              p.count ? (
                <span
                  key={p.label}
                  className={p.colour}
                  style={{ flexGrow: p.count, flexBasis: 0 }}
                />
              ) : null,
            )}
          </span>
          <ul className="mt-4 space-y-2.5 text-sm">
            {parts.map((p) => (
              <li key={p.label} className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn("size-2.5 rounded-[3px]", p.colour)}
                />
                <span className="flex-1">{p.label}</span>
                {p.value ? (
                  <span className="text-muted-foreground tabular-nums">
                    {money(p.value)}
                  </span>
                ) : null}
                <span className="min-w-6 text-right font-semibold tabular-nums">
                  {p.count}
                </span>
              </li>
            ))}
          </ul>
          {days === null ? null : (
            <p className="mt-auto pt-4 text-[13px] text-muted-foreground">
              {days < 1
                ? "Customers usually answer the same day."
                : `Customers take ${many(days, "day")} to answer on average.`}
            </p>
          )}
        </div>
      ) : (
        <p className="grid flex-1 place-content-center border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          No quotations sent in the last 6 months.
        </p>
      )}
    </Card>
  );
}

export function TopList({
  title,
  unit,
  rows,
  range,
}: {
  title: string;
  /** What `count` counts: "invoice", "unit". */
  unit: string;
  rows: MoneyOverview["topCustomers"] | MoneyOverview["topProducts"];
  range: MoneyOverview["range"];
}) {
  const most = Math.max(1, ...rows.map((r) => r.sales));
  return (
    <Card
      title={title}
      note="By sales, last 12 months"
      action={{
        href: `/admin/reports/sales?period=custom&from=${range.from}&to=${range.to}`,
        label: "Report",
      }}
      className="h-full"
    >
      {rows.length ? (
        <ol className="flex-1 space-y-3.5 border-t border-border/60 px-5 py-4 text-sm">
          {rows.map((r) => (
            <li key={r.key}>
              <span className="flex items-baseline justify-between gap-3">
                {r.href ? (
                  <Link
                    href={r.href}
                    title={r.name}
                    className="min-w-0 truncate rounded font-medium outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    {r.name}
                  </Link>
                ) : (
                  <span title={r.name} className="min-w-0 truncate font-medium">
                    {r.name}
                  </span>
                )}
                <span className="font-medium tabular-nums">
                  {money(r.sales)}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"
              >
                <span
                  className="block h-full rounded-full bg-[#257de0]"
                  style={{ width: `${(r.sales / most) * 100}%` }}
                />
              </span>
              <span className="mt-1 flex justify-between gap-3 text-[13px] text-muted-foreground tabular-nums">
                <span>{many(r.count, unit)}</span>
                <span>
                  {r.profit === null
                    ? "Cost not known"
                    : `${money(Math.abs(r.profit))} ${r.profit < 0 ? "loss" : "profit"}`}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="grid flex-1 place-content-center border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          No sales in the last 12 months.
        </p>
      )}
    </Card>
  );
}

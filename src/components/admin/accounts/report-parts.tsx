// src/components/admin/accounts/report-parts.tsx
// Server components shared by the money, report and VAT pages: the bar with the reports and
// the period, ranked bars, notices, and who owes what.
import { ChevronDown, Download } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { hrefWith } from "@/components/admin/shared/lists/list-page";
import { btn, card, input } from "@/components/admin/shared/styles";
import { formatPrice } from "@/lib/catalog/format";
import { type Period, periodName, type readDay } from "@/lib/reports/period";
import { cn } from "@/lib/utils";

const base = "/admin/reports";

export const reports = [
  { key: "summary", href: base, label: "Summary" },
  { key: "sales", href: `${base}/sales`, label: "Sales" },
  { key: "profit", href: `${base}/profit`, label: "Profit" },
  { key: "balance", href: `${base}/balance`, label: "Balance sheet" },
  { key: "receivables", href: `${base}/receivables`, label: "Customers owe" },
  { key: "payables", href: `${base}/payables`, label: "Bills to pay" },
] as const;
export type ReportKey = (typeof reports)[number]["key"];

/** "৳1,25,000", with a real minus sign for a loss. */
export const money = (n: number) =>
  `${n < 0 ? "−" : ""}${formatPrice(Math.abs(n))}`;
/** With a plus for money in. */
export const signed = (n: number) => `${n > 0 ? "+" : ""}${money(n)}`;
export const percent = (n: number | null) =>
  n === null ? "—" : `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`;

/** Colours that mean the same on every report (as on the sales and profit chart). */
export const colours = {
  sales: "bg-[#257de0]",
  profit: "bg-[#f47230]",
  cost: "bg-[#c9b8b4]",
};

/* ------------------------------------------------------------- the bar on top */

const tab = (active: boolean) =>
  cn(
    "flex h-9 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
    active &&
      "bg-primary/[0.09] text-primary hover:bg-primary/[0.09] hover:text-primary",
  );

/** A plain link: it downloads a file, it isn't a page to prefetch. */
export const ExcelLink = ({
  href,
  className = btn,
}: {
  href: string;
  className?: string;
}) => (
  <a href={href} download className={cn(className, "print:hidden")}>
    <Download className="size-4" aria-hidden="true" />
    Download for Excel
  </a>
);

export function ReportFrame({
  report,
  title,
  description,
  period,
  dated = true,
  picker,
  download,
  children,
}: {
  report: ReportKey;
  title: string;
  /** What it covers. */
  description: string;
  period: Period;
  /** False for reports that show today's position whatever the period. */
  dated?: boolean;
  /** In place of the period. */
  picker?: ReactNode;
  /** Added to the download link. */
  download?: Record<string, string>;
  children: ReactNode;
}) {
  const here = reports.find((r) => r.key === report)?.href ?? base;
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* On screen the tabs say this already */}
      <h1 className="sr-only print:not-sr-only print:text-xl print:font-semibold">
        {title}
      </h1>
      <p className="mb-4 hidden text-sm print:block">{description}</p>
      <div className={cn(card, "mb-5 print:hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3">
          <nav aria-label="Reports">
            <ul className="flex flex-wrap gap-1">
              {reports.map((r) => (
                <li key={r.key}>
                  <Link
                    href={hrefWith(r.href, period.query)}
                    aria-current={r.key === report ? "page" : undefined}
                    className={tab(r.key === report)}
                  >
                    {r.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {report === "summary" ? null : (
            <ExcelLink
              href={hrefWith(`${base}/export`, {
                report,
                ...period.query,
                ...download,
              })}
            />
          )}
        </div>
        <div className="border-t border-border/60 px-3 py-2.5">
          {picker ??
            (dated ? (
              <PeriodPicker here={here} period={period} />
            ) : (
              <p className="px-3 text-[13px] text-muted-foreground">
                {description}
              </p>
            ))}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </div>
  );
}

/** Ready-made choices on the left, any dates on the right. */
function Picker({
  label,
  choices,
  here,
  formKey,
  children,
}: {
  label: string;
  choices: { label: string; href: string; current: boolean }[];
  here: string;
  /** So the boxes follow when another choice is picked. */
  formKey: string;
  /** The boxes. */
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 print:hidden">
      <nav aria-label={label}>
        <ul className="flex flex-wrap gap-1">
          {choices.map((c) => (
            <li key={c.label}>
              <Link
                href={c.href}
                aria-current={c.current ? "true" : undefined}
                className={tab(c.current)}
              >
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <form
        key={formKey}
        action={here}
        className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      >
        {children}
        <button type="submit" className={cn(btn, "text-foreground")}>
          Show
        </button>
      </form>
    </div>
  );
}

const dateBox = cn(input, "h-9 w-auto text-foreground");

/** This or last month or financial year, or any dates. */
export const PeriodPicker = ({
  here,
  period,
}: {
  here: string;
  period: Period;
}) => (
  <Picker
    label="Period"
    here={here}
    formKey={`${period.from}${period.to}`}
    choices={(Object.keys(periodName) as (keyof typeof periodName)[]).map(
      (k) => ({
        label: periodName[k],
        href: hrefWith(here, { period: k === "this-year" ? undefined : k }),
        current: period.key === k,
      }),
    )}
  >
    <input type="hidden" name="period" value="custom" />
    <input
      type="date"
      name="from"
      aria-label="From"
      required
      defaultValue={period.from}
      className={dateBox}
    />
    to
    <input
      type="date"
      name="to"
      aria-label="To"
      required
      defaultValue={period.to}
      className={dateBox}
    />
  </Picker>
);

/** The end of which day a balance sheet is for. */
export const DayPicker = ({
  here,
  on,
}: {
  here: string;
  on: ReturnType<typeof readDay>;
}) => (
  <Picker
    label="Day"
    here={here}
    formKey={on.day}
    choices={on.choices.map((c) => ({
      label: c.label,
      href: hrefWith(here, { on: c.day === on.today ? undefined : c.day }),
      current: c.day === on.day,
    }))}
  >
    <input
      type="date"
      name="on"
      aria-label="Day"
      required
      max={on.today}
      defaultValue={on.day}
      className={dateBox}
    />
  </Picker>
);

/* --------------------------------------------------------------- the contents */

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-amber-500/25 bg-amber-50 px-5 py-3.5 text-sm text-amber-950 [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-2">
      {children}
    </div>
  );
}

/** Rows past the first few of a list, opened with a click. No script needed. */
export const More = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <details className="group/more">
    <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
      <span className="group-open/more:hidden">{label}</span>
      <span className="hidden group-open/more:inline">Show fewer</span>
      <ChevronDown
        className="size-3.5 transition-transform group-open/more:rotate-180"
        aria-hidden="true"
      />
    </summary>
    {children}
  </details>
);

export type BarRow = {
  key: string;
  label: string;
  href?: string | null;
  amount: string;
  /** Under the label. */
  note?: ReactNode;
  /** Length of the bar, against the longest one. */
  size: number;
  /** Something about it isn't right yet. */
  warn?: boolean;
};

/** Rows with a bar each: the longest is the biggest. */
export function BarRows({
  rows,
  show = 8,
  colour = colours.sales,
  rest,
}: {
  rows: BarRow[];
  show?: number;
  colour?: string;
  /** Said under the last one, when some are only in the download. */
  rest?: string;
}) {
  const max = Math.max(...rows.map((r) => r.size), 1);
  const draw = (list: BarRow[]) => (
    <ul>
      {list.map((r) => (
        <li
          key={r.key}
          className="relative rounded-xl px-3 py-2.5 text-sm transition-colors has-[a]:hover:bg-[#f9f7f7]"
        >
          <span className="flex items-baseline justify-between gap-4">
            {r.href ? (
              <Link
                href={r.href}
                className="min-w-0 truncate font-semibold outline-none after:absolute after:inset-0 after:rounded-xl hover:text-primary focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {r.label}
              </Link>
            ) : (
              <span className="min-w-0 truncate font-semibold">{r.label}</span>
            )}
            <span className="shrink-0 font-semibold tabular-nums">
              {r.amount}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="mt-2 block h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]"
          >
            <span
              className={cn("block h-full rounded-full", colour)}
              style={{ width: `${Math.max(0, (r.size / max) * 100)}%` }}
            />
          </span>
          {r.note ? (
            <span
              className={cn(
                "mt-1.5 block text-[13px] text-muted-foreground tabular-nums",
                r.warn && "text-amber-800",
              )}
            >
              {r.note}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="p-2">
      {draw(rows.slice(0, show))}
      {rows.length > show ? (
        <More label={`Show ${rows.length - show} more`}>
          {draw(rows.slice(show))}
          {rest ? (
            <p className="px-3 py-2 text-[13px] text-muted-foreground">
              {rest}
            </p>
          ) : null}
        </More>
      ) : null}
    </div>
  );
}

/** An amount on a statement: what it is, a note, and optionally a bar of its share. */
export function SumRow({
  label,
  note,
  amount,
  href,
  share,
  colour = colours.cost,
  strong,
  total,
}: {
  label: string;
  note?: ReactNode;
  amount: number;
  href?: string;
  /** 0 to 1; leave it out for a row without a bar. The list around it is a `@container`. */
  share?: number;
  colour?: string;
  strong?: boolean;
  /** The result. */
  total?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 rounded-xl px-3 py-2.5 text-sm",
        share !== undefined &&
          "@2xl:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_8.5rem]",
        href && "transition-colors hover:bg-[#f9f7f7]",
        total && "bg-[#f6f1f0] py-3.5",
      )}
    >
      <dt>
        <span className={cn((strong || total) && "font-semibold")}>
          {href ? (
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 after:rounded-xl hover:text-primary focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {label}
            </Link>
          ) : (
            label
          )}
        </span>
        {note ? (
          <span className="block text-[13px] text-muted-foreground">
            {note}
          </span>
        ) : null}
      </dt>
      {share === undefined ? null : (
        <dd
          aria-hidden="true"
          className="h-2 overflow-hidden rounded-full bg-foreground/[0.06] @max-2xl:order-last @max-2xl:col-span-2"
        >
          <span
            className={cn("block h-full rounded-full", colour)}
            style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }}
          />
        </dd>
      )}
      <dd
        className={cn(
          "text-right whitespace-nowrap tabular-nums",
          (strong || total) && "font-semibold",
          total && "font-heading text-xl",
          total && amount < 0 && "text-destructive",
        )}
      >
        {/* −0 for a cost of nothing */}
        {money(amount || 0)}
      </dd>
    </div>
  );
}

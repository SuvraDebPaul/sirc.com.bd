// src/components/admin/report-parts.tsx
// Server components shared by the business reports: the frame with its tabs and period, the
// summary strip, and the table of who owes what by how late it is.
import { Download } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatPrice } from "@/lib/catalog/format";
import { ageBands, type ageing } from "@/lib/reports/figures";
import { type Period, periodName, type readDay } from "@/lib/reports/period";
import { cn } from "@/lib/utils";
import { btn, card, input } from "./styles";
import { hrefWith, PageHeader, TableFrame } from "./ui";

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
export const percent = (n: number | null) =>
  n === null ? "—" : `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`;

export function ReportFrame({
  report,
  title,
  description,
  period,
  dated = true,
  download,
  children,
}: {
  report: ReportKey;
  title: string;
  description: string;
  period: Period;
  /** False for reports that show today's position whatever the period. */
  dated?: boolean;
  /** Added to the download link. */
  download?: Record<string, string>;
  children: ReactNode;
}) {
  const here = reports.find((r) => r.key === report)?.href ?? base;
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section={base}
        title={title}
        description={description}
        actions={
          report === "summary" ? undefined : (
            // A plain link: it downloads a file, it isn't a page to prefetch
            <a
              href={hrefWith(`${base}/export`, {
                report,
                ...period.query,
                ...download,
              })}
              download
              className={cn(btn, "print:hidden")}
            >
              <Download className="size-4" aria-hidden="true" />
              Download for Excel
            </a>
          )
        }
      />
      <nav
        aria-label="Reports"
        className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 print:hidden"
      >
        <ul className="flex w-max gap-1 rounded-xl border bg-background p-1 shadow-xs">
          {reports.map((r) => (
            <li key={r.key}>
              <Link
                href={hrefWith(r.href, period.query)}
                aria-current={r.key === report ? "page" : undefined}
                className={cn(
                  "block rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  r.key === report &&
                    "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                )}
              >
                {r.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {dated ? <PeriodPicker here={here} period={period} /> : null}
      <div className="space-y-6">{children}</div>
    </div>
  );
}

/** This or last month or financial year, or any dates. */
export function PeriodPicker({
  here,
  period,
}: {
  here: string;
  period: Period;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between print:hidden">
      <nav aria-label="Period" className="flex flex-wrap gap-2">
        {(Object.keys(periodName) as (keyof typeof periodName)[]).map((k) => (
          <Link
            key={k}
            href={hrefWith(here, {
              period: k === "this-year" ? undefined : k,
            })}
            aria-current={period.key === k ? "true" : undefined}
            className={cn(
              btn,
              period.key === k && "border-primary/50 text-primary",
            )}
          >
            {periodName[k]}
          </Link>
        ))}
      </nav>
      {/* Keyed so the dates follow when another period is picked */}
      <form
        key={`${period.from}${period.to}`}
        action={here}
        className="flex flex-wrap items-center gap-2 text-sm"
      >
        <input type="hidden" name="period" value="custom" />
        <input
          type="date"
          name="from"
          aria-label="From"
          required
          defaultValue={period.from}
          className={cn(input, "h-9 w-auto")}
        />
        to
        <input
          type="date"
          name="to"
          aria-label="To"
          required
          defaultValue={period.to}
          className={cn(input, "h-9 w-auto")}
        />
        <button type="submit" className={btn}>
          Show
        </button>
      </form>
    </div>
  );
}

/** The end of which day a balance sheet is for. */
export function DayPicker({
  here,
  on,
}: {
  here: string;
  on: ReturnType<typeof readDay>;
}) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between print:hidden">
      <nav aria-label="Day" className="flex flex-wrap gap-2">
        {on.choices.map((c) => (
          <Link
            key={c.label}
            href={hrefWith(here, {
              on: c.day === on.today ? undefined : c.day,
            })}
            aria-current={c.day === on.day ? "true" : undefined}
            className={cn(
              btn,
              c.day === on.day && "border-primary/50 text-primary",
            )}
          >
            {c.label}
          </Link>
        ))}
      </nav>
      <form
        key={on.day}
        action={here}
        className="flex flex-wrap items-center gap-2 text-sm"
      >
        <input
          type="date"
          name="on"
          aria-label="Day"
          required
          max={on.today}
          defaultValue={on.day}
          className={cn(input, "h-9 w-auto")}
        />
        <button type="submit" className={btn}>
          Show
        </button>
      </form>
    </div>
  );
}

export function Figures({
  label,
  items,
}: {
  label: string;
  items: {
    label: string;
    value: string;
    note?: ReactNode;
    href?: string;
    tone?: "bad" | "warn";
  }[];
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        card,
        "grid divide-y overflow-hidden sm:grid-cols-2 sm:divide-x lg:divide-y-0",
        items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
      )}
    >
      {items.map((i) => (
        <div
          key={i.label}
          className={cn("relative px-5 py-4", i.href && "hover:bg-muted/40")}
        >
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {i.href ? (
              <Link href={i.href} className="after:absolute after:inset-0">
                {i.label}
              </Link>
            ) : (
              i.label
            )}
          </p>
          <p
            className={cn(
              "mt-1 font-heading text-xl font-semibold tabular-nums",
              i.tone === "bad" && "text-destructive",
              i.tone === "warn" && "text-amber-700",
            )}
          >
            {i.value}
          </p>
          {i.note ? (
            <p className="text-xs text-muted-foreground">{i.note}</p>
          ) : null}
        </div>
      ))}
    </section>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-900">
      {children}
    </div>
  );
}

export const Heading = ({
  title,
  note,
}: {
  title: string;
  note?: ReactNode;
}) => (
  <div className="mb-3">
    <h2 className="font-heading text-base font-semibold">{title}</h2>
    {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
  </div>
);

export const totalRow =
  "border-t bg-muted/30 font-semibold tabular-nums [&_th]:py-3 [&_th]:text-sm! [&_th]:tracking-normal! [&_th]:text-foreground! [&_th]:normal-case!";

/** Who owes what, by days past the due date. */
export function AgeingTable({
  data,
  party,
  partyHref,
  advanceLabel,
}: {
  data: ReturnType<typeof ageing>;
  party: string;
  partyHref: string;
  advanceLabel: string;
}) {
  const showAdvance = data.advance > 0;
  return (
    <TableFrame>
      <thead>
        <tr>
          <th scope="col">{party}</th>
          {ageBands.map((b, n) => (
            <th key={b} scope="col" className="text-right whitespace-nowrap">
              {b}
              {n ? <span className="sr-only"> days late</span> : null}
            </th>
          ))}
          <th scope="col" className="text-right">
            Total
          </th>
          {showAdvance ? (
            <th scope="col" className="text-right">
              {advanceLabel}
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {data.rows.map((r) => (
          <tr key={r.partyId} className="relative">
            <td>
              <Link
                href={`${partyHref}/${r.partyId}`}
                className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
              >
                {r.party}
              </Link>
            </td>
            {r.bands.map((n, b) => (
              <td
                key={ageBands[b]}
                className={cn(
                  "text-right whitespace-nowrap tabular-nums",
                  !n && "text-muted-foreground",
                  n > 0 && b > 2 && "font-medium text-destructive",
                )}
              >
                {n ? money(n) : "—"}
              </td>
            ))}
            <td className="text-right font-semibold whitespace-nowrap tabular-nums">
              {money(r.total)}
            </td>
            {showAdvance ? (
              <td className="text-right whitespace-nowrap tabular-nums">
                {r.advance ? money(r.advance) : "—"}
              </td>
            ) : null}
          </tr>
        ))}
      </tbody>
      <tfoot className={totalRow}>
        <tr>
          <th scope="row">Total</th>
          {data.bands.map((n, b) => (
            <td key={ageBands[b]} className="text-right whitespace-nowrap">
              {n ? money(n) : "—"}
            </td>
          ))}
          <td className="text-right whitespace-nowrap">{money(data.total)}</td>
          {showAdvance ? (
            <td className="text-right whitespace-nowrap">
              {money(data.advance)}
            </td>
          ) : null}
        </tr>
      </tfoot>
    </TableFrame>
  );
}

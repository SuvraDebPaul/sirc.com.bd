// src/components/admin/purchases/expense-list.tsx
// The cards, category chips and lines of the expenses page. They only draw what they're given.
import { Paperclip } from "lucide-react";
import Link from "next/link";
import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import {
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineGap,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import { hrefWith } from "@/components/admin/shared/lists/list-page";
import type {
  getExpenseFigures,
  listExpenses,
} from "@/lib/admin/purchases/expenses";
import { expenseState } from "@/lib/admin/shared/labels";
import { formatPrice } from "@/lib/catalog/format";
import { dayOf, formatDay } from "@/lib/dates";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";

export function ExpenseFigures({
  f,
  month,
  kind,
  noReceipt,
}: {
  f: Awaited<ReturnType<typeof getExpenseFigures>>;
  /** What the list is showing. */
  month?: string;
  kind?: string;
  noReceipt: boolean;
}) {
  // Money for admins, a count for everyone else
  const figure = (s: { count: number; taka: number | null }) =>
    s.taka === null ? s.count : formatPrice(s.taka);
  const now = month === f.month && !noReceipt;
  return (
    <FigureRow>
      <SplitCard
        label="Expenses this month"
        count={f.all.count}
        what={`${f.last.count} last month`}
        parts={[
          {
            n: f.business.count,
            text: "running costs",
            colour: "bg-[#f47230]",
          },
          { n: f.import.count, text: "for imports", colour: "bg-white/55" },
          { n: f.deal.count, text: "for sales orders", colour: "bg-white/25" },
        ]}
      />
      <FigureLink
        href={hrefWith("/admin/expenses", { month: f.month })}
        current={now && !kind}
        label="Spent this month"
        value={figure(f.all)}
        empty={!f.all.count}
      >
        {f.last.taka === null
          ? "Expenses recorded"
          : `${formatPrice(f.last.taka)} last month`}
      </FigureLink>
      <FigureLink
        href={hrefWith("/admin/expenses", { month: f.month, kind: "business" })}
        current={now && kind === "business"}
        label="Running costs this month"
        value={figure(f.business)}
        empty={!f.business.count}
      >
        Rent, salary, bills and supplies
      </FigureLink>
      <FigureLink
        href="/admin/expenses?receipt=none"
        current={noReceipt && !month && !kind}
        label="Without a receipt"
        value={f.missing}
        empty={!f.missing}
      >
        {f.missing
          ? f.missingNow
            ? `${f.missingNow} from this month`
            : "None from this month"
          : "Every one has its receipt"}
      </FigureLink>
    </FigureRow>
  );
}

type List = Awaited<ReturnType<typeof listExpenses>>;

/** What the list adds up to, and its categories to pick from. */
export function ExpenseCategories({
  data,
  query,
}: {
  data: List;
  /** The other filters. */
  query: Record<string, string | undefined>;
}) {
  if (!data.categories.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border/60 px-5 py-3.5">
      <p className="mr-2 text-sm text-muted-foreground tabular-nums">
        {data.sum === null ? null : (
          <span className="font-semibold text-foreground">
            {formatPrice(data.sum)}
          </span>
        )}{" "}
        {data.sum === null ? "" : "in "}
        {plural(data.total, "expense")}
      </p>
      {data.categories.map((c) => {
        const active = c.name === data.category;
        return (
          <Link
            key={c.name}
            href={hrefWith("/admin/expenses", {
              ...query,
              category: active ? undefined : c.name,
            })}
            aria-current={active ? "true" : undefined}
            title={active ? "Show every category" : undefined}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-primary text-primary-foreground"
                : "bg-[#f7f5f5] hover:bg-[#f1eded]",
            )}
          >
            {c.name}
            <span
              className={cn(
                "font-normal tabular-nums",
                active ? "opacity-85" : "text-muted-foreground",
              )}
            >
              {c.amount === null ? c.count : formatPrice(c.amount)}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

const reason = (e: List["rows"][number]) =>
  e.purchase
    ? `For ${e.purchase.number}, ${e.purchase.supplier.name}`
    : e.order
      ? `For ${e.order.number}, ${e.order.company || e.order.name}`
      : null;

export function ExpenseLines({
  rows,
  today,
}: {
  rows: List["rows"];
  today: string;
}) {
  return (
    <DayGroups rows={rows} day={(e) => dayOf(e.date)} today={today}>
      {(e) => {
        const href = `/admin/expenses/${e.id}`;
        const title = `${e.category}, ${e.number}`;
        return (
          <ListLine
            key={e.id}
            href={href}
            title={e.category}
            {...expenseState(e)}
            detail={[
              e.number,
              e.payee && `to ${e.payee}`,
              e.mode,
              e.account && `from ${e.account.name}`,
              e.reference,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={[reason(e), e.notes].filter(Boolean).join(" · ") || null}
            amount={formatPrice(e.amount)}
            when={formatDay(e.date)}
          >
            {e.hasFile ? (
              <LineStep href={href} label="Open expense" title={title} />
            ) : (
              <LineStep
                href={`${href}#receipt`}
                label="Add receipt"
                title={title}
              />
            )}
            {e.hasFile ? (
              <a
                href={`${href}/receipt`}
                target="_blank"
                rel="noopener"
                className={lineAction}
                title="Open the receipt"
                aria-label={`Receipt of ${title}`}
              >
                <Paperclip className="size-4" aria-hidden="true" />
              </a>
            ) : (
              <LineGap />
            )}
          </ListLine>
        );
      }}
    </DayGroups>
  );
}

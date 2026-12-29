// src/components/admin/shared/lists/payments-frame.tsx
// Payments received and payments made: the same page, about money coming in and going out.
import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { primary, successNotice } from "@/components/admin/shared/styles";
import { paymentTimeName, paymentTimes } from "@/lib/admin/shared/labels";
import { formatPrice } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";
import { FigureLink, FigureRow, SplitCard } from "./figure-cards";
import { FilterMenu } from "./filter-menu";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "./list-page";

type Sum = { count: number; taka: number | null };

/** Money for admins, a count for everyone else. */
export const sumOrCount = (s: Sum) =>
  s.taka === null ? s.count : formatPrice(s.taka);

export function PaymentsFrame({
  title,
  base,
  deleted,
  q,
  data,
  figures,
  search,
  add,
  none,
  children,
}: {
  title: string;
  /** "/admin/payments" */
  base: string;
  deleted: boolean;
  q?: string;
  data: {
    mode?: string;
    when?: string;
    left?: boolean;
    modes: { mode: string; count: number }[];
    rows: unknown[];
    page: number;
    pages: number;
    total: number;
  };
  figures: ReactNode;
  /** What the search box finds. */
  search: string;
  /** The button for a new one. */
  add: string;
  /** Said when nothing was recorded yet. */
  none: string;
  /** The lines. */
  children: ReactNode;
}) {
  const { mode, when } = data;
  const left = data.left ? "advance" : undefined;
  const modes = data.modes.map((m) => m.mode);
  const filtered = Boolean(q || mode || when || left);
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">{title}</h1>
      {deleted ? <p className={successNotice}>Payment deleted.</p> : null}
      {figures}

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base={base}
            label="Filter by mode"
            param="mode"
            statuses={modes}
            names={Object.fromEntries(modes.map((m) => [m, m]))}
            counts={Object.fromEntries(
              data.modes.map((m) => [m.mode, m.count]),
            )}
            current={mode}
            q={q}
            keep={{ when, left }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action={base}
              q={q}
              keep={{ mode, when, left }}
              placeholder={search}
            />
            <FilterMenu
              label="Any date"
              options={[undefined, ...paymentTimes].map((t) => ({
                label: t ? paymentTimeName[t] : "Any date",
                href: hrefWith(base, { q, mode, when: t, left }),
                current: t === when,
              }))}
            />
            <FilterMenu
              label="Used or not"
              options={[undefined, "advance"].map((l) => ({
                label: l ? "Advance left" : "Used or not",
                href: hrefWith(base, { q, mode, when, left: l }),
                current: l === left,
              }))}
            />
            <Link href={`${base}/new`} className={cn(primary, "shrink-0")}>
              <Plus className="size-4" aria-hidden="true" />
              {add}
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          children
        ) : (
          <EmptyState
            title={filtered ? "No payments match" : "No payments yet"}
            text={filtered ? "Try another search, mode or date." : none}
          />
        )}

        <Pagination
          base={base}
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ q, mode, when, left }}
        />
      </ListCard>
    </div>
  );
}

/** The cards on top; the last one, what's still open, is the page's own. */
export function PaymentCards({
  base,
  month,
  last,
  monthAdvances,
  advances,
  advancesNote,
  thisMonth,
  when,
  left,
  children,
}: {
  base: string;
  month: Sum;
  last: Sum;
  /** This month's payments with something not used yet. */
  monthAdvances: number;
  advances: Sum;
  advancesNote: string;
  /** "Received this month" */
  thisMonth: string;
  /** What the list is showing. */
  when?: string;
  left?: boolean;
  children: ReactNode;
}) {
  return (
    <FigureRow>
      <SplitCard
        label="Payments this month"
        count={month.count}
        what={`${last.count} last month`}
        parts={[
          {
            n: monthAdvances,
            text: "with an advance left",
            colour: "bg-[#f47230]",
          },
          {
            n: month.count - monthAdvances,
            text: "fully used",
            colour: "bg-white/55",
          },
        ]}
      />
      <FigureLink
        href={`${base}?when=month`}
        current={when === "month" && !left}
        label={thisMonth}
        value={sumOrCount(month)}
        empty={!month.count}
      >
        {last.taka === null
          ? "Payments recorded"
          : `${formatPrice(last.taka)} last month`}
      </FigureLink>
      <FigureLink
        href={`${base}?left=advance`}
        current={left && !when}
        label="Advances not used"
        value={sumOrCount(advances)}
        empty={!advances.count}
      >
        {advancesNote}
      </FigureLink>
      {children}
    </FigureRow>
  );
}

// src/components/admin/shared/lists/list-page.tsx
// What every list page is made of: the card, its status tabs, search, page numbers and the
// message when there is nothing to show. All plain links and GET forms.
import {
  ChevronLeft,
  ChevronRight,
  Inbox,
  type LucideIcon,
  Search,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { card, input } from "../styles";

type Query = Record<string, string | undefined>;

export const hrefWith = (base: string, query: Query) => {
  const qs = new URLSearchParams(
    Object.entries(query).filter((e): e is [string, string] => Boolean(e[1])),
  ).toString();
  return qs ? `${base}?${qs}` : base;
};

/**
 * A list page's one card: a ListToolbar, then the table (or empty state) and the page
 * numbers, which drop their own frames inside it.
 */
export const ListCard = ({ children }: { children: ReactNode }) => (
  <section className={cn(card, "list-card overflow-hidden")}>
    {children}
  </section>
);

/** Top of a ListCard: tabs on the left, search on the right, on two lines when tight. */
export const ListToolbar = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 p-3">
    {children}
  </div>
);

/** Status filter tabs, keeping the search term. */
export function StatusTabs<S extends string>({
  base,
  statuses,
  names,
  counts,
  current,
  q,
  allCount,
  keep,
  param = "status",
  label = "Filter by status",
}: {
  base: string;
  statuses: readonly S[];
  names: Record<S, string>;
  counts: Partial<Record<S, number>>;
  current?: S;
  q?: string;
  /** When the tabs overlap or don't cover everything, the "All" figure. */
  allCount?: number;
  /** Other filters to keep when switching tabs. */
  keep?: Query;
  /** The name in the URL. */
  param?: string;
  label?: string;
}) {
  const all =
    allCount ??
    (Object.values(counts) as (number | undefined)[]).reduce<number>(
      (a, b) => a + (b ?? 0),
      0,
    );
  const tabs = [
    { key: undefined, label: "All", count: all },
    ...statuses.map((s) => ({
      key: s,
      label: names[s],
      count: counts[s] ?? 0,
    })),
  ];
  return (
    <nav
      aria-label={label}
      className="max-w-full overflow-x-auto [scrollbar-width:none]"
    >
      <ul className="flex w-max gap-1">
        {tabs.map((t) => {
          const active = t.key === current;
          return (
            <li key={t.label}>
              <Link
                href={hrefWith(base, { ...keep, [param]: t.key, q })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
                  active &&
                    "bg-primary/[0.09] text-primary hover:bg-primary/[0.09] hover:text-primary",
                )}
              >
                {t.label}
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    active ? "text-primary/80" : "text-muted-foreground/80",
                  )}
                >
                  {t.count.toLocaleString("en-US")}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Plain GET form: works without JavaScript and keeps the URL shareable. */
export function SearchBox({
  action,
  q,
  status,
  placeholder,
  keep,
}: {
  action: string;
  q?: string;
  status?: string;
  placeholder: string;
  /** Other filters to keep when searching. */
  keep?: Query;
}) {
  return (
    <search className="w-full sm:w-auto sm:max-w-sm sm:grow sm:basis-72">
      <form action={action} className="relative">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        {Object.entries(keep ?? {}).map(([k, v]) =>
          v ? <input key={k} type="hidden" name={k} value={v} /> : null,
        )}
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={placeholder}
          aria-label={placeholder}
          className={cn(
            input,
            "border-transparent bg-[#f7f5f5] pl-9 shadow-none hover:bg-[#f1eded] focus-visible:bg-background",
          )}
        />
      </form>
    </search>
  );
}

/** Page numbers to show: first, last, and a window around the current page. */
function pageWindow(page: number, pages: number) {
  const set = new Set([1, pages, page - 1, page, page + 1]);
  const list = [...set]
    .filter((p) => p >= 1 && p <= pages)
    .sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  for (const p of list) {
    const prev = out.at(-1);
    if (typeof prev === "number" && p - prev > 1) out.push("gap");
    out.push(p);
  }
  return out;
}

export function Pagination({
  base,
  page,
  pages,
  total,
  query,
}: {
  base: string;
  page: number;
  pages: number;
  total: number;
  query: Query;
}) {
  if (pages <= 1) return null;
  const link = (p: number) =>
    hrefWith(base, { ...query, page: p > 1 ? String(p) : undefined });
  const square =
    "inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg px-2.5 text-sm font-medium transition-colors";
  const idle = "hover:bg-muted";
  const off = "aria-disabled:pointer-events-none aria-disabled:opacity-40";
  return (
    <nav
      aria-label="Pages"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 border-border/60 text-sm text-muted-foreground in-[.list-card]:mt-0 in-[.list-card]:border-t in-[.list-card]:px-5 in-[.list-card]:py-3"
    >
      <span>
        Page <span className="font-medium text-foreground">{page}</span> of{" "}
        {pages} · {total.toLocaleString("en-US")} results
      </span>
      <span className="flex items-center gap-1">
        <Link
          href={link(page - 1)}
          aria-disabled={page <= 1}
          aria-label="Previous page"
          className={cn(square, idle, off)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Link>
        {pageWindow(page, pages).map((p, i) =>
          p === "gap" ? (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: gaps have no identity
              key={`gap-${i}`}
              aria-hidden="true"
              className="px-1 text-muted-foreground/70"
            >
              …
            </span>
          ) : (
            <Link
              key={p}
              href={link(p)}
              aria-current={p === page ? "page" : undefined}
              aria-label={`Page ${p}`}
              className={cn(
                square,
                "max-sm:hidden",
                p === page
                  ? "bg-primary/[0.09] text-primary"
                  : cn(idle, "text-foreground"),
                (p === page || p === 1 || p === pages) && "max-sm:inline-flex",
              )}
            >
              {p}
            </Link>
          ),
        )}
        <Link
          href={link(page + 1)}
          aria-disabled={page >= pages}
          aria-label="Next page"
          className={cn(square, idle, off)}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </span>
    </nav>
  );
}

export function EmptyState({
  title,
  text,
  icon: Icon = Inbox,
  action,
}: {
  title: string;
  text?: string;
  icon?: LucideIcon;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-[1.125rem] border border-dashed bg-background/60 px-6 py-14 text-center in-[.list-card]:rounded-none in-[.list-card]:border-0 in-[.list-card]:border-t in-[.list-card]:border-solid in-[.list-card]:border-border/60">
      <Icon
        aria-hidden="true"
        className="mb-3 size-8 text-muted-foreground/70"
        strokeWidth={1.5}
      />
      <p className="font-heading font-semibold">{title}</p>
      {text ? (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

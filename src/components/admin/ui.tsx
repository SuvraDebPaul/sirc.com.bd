// src/components/admin/ui.tsx
// Small server components shared by the back-office pages: page header, cards, status
// badges and tabs, search, tables, pagination and empty states.
import {
  ChevronLeft,
  ChevronRight,
  Inbox,
  type LucideIcon,
  Printer,
  Search,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { adminSection } from "@/config/admin-nav";
import { statusTone, toneClass } from "@/lib/admin/labels";
import { DEFAULT_ORIGIN, missingOrigin } from "@/lib/quotations/text";
import { cn } from "@/lib/utils";
import { PdfIcon } from "./pdf-icon";
import { btn, card, cardHeader, heroCard, input } from "./styles";

/**
 * Page title, description and actions. The top bar already names the section, so a page
 * titled the same keeps its title for screen readers only.
 */
export function PageHeader({
  title,
  description,
  back,
  actions,
  section,
  media,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
  section?: string;
  /** Next to the title, e.g. a product photo. */
  media?: ReactNode;
}) {
  const sec = adminSection(section ?? back?.href ?? "");
  const named = !back && title === sec?.label;
  return (
    <div className="mb-5">
      {back ? (
        <Link
          href={back.href}
          className="group mb-4 inline-flex h-8 items-center gap-1 rounded-full border bg-background pr-3 pl-2 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:border-foreground/20 hover:text-foreground"
        >
          <ChevronLeft
            className="size-3.5 transition-transform group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          {media}
          <div className="min-w-0">
            <h1
              className={
                named
                  ? "sr-only"
                  : "font-heading text-2xl leading-tight font-semibold tracking-tight"
              }
            >
              {title}
            </h1>
            {description ? (
              <div
                className={cn(
                  "max-w-3xl text-sm text-muted-foreground",
                  !named && "mt-0.5",
                )}
              >
                {description}
              </div>
            ) : null}
          </div>
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

const badge =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";
const dot = (
  <span
    aria-hidden="true"
    className="size-1.5 shrink-0 rounded-full bg-current opacity-70"
  />
);

export function StatusBadge({
  status,
  label,
}: {
  status: keyof typeof statusTone;
  label: string;
}) {
  return (
    <span className={cn(badge, toneClass[statusTone[status]])}>
      {dot}
      {label}
    </span>
  );
}

/** Coloured label that isn't an order/lead/product status (roles, account state). */
export const Pill = ({
  tone,
  children,
}: {
  tone: keyof typeof toneClass;
  children: ReactNode;
}) => <span className={cn(badge, toneClass[tone])}>{children}</span>;

export function Panel({
  id,
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
  bodyClassName,
}: {
  /** For links to this panel (#id). */
  id?: string;
  title?: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      id={id}
      className={cn(card, "overflow-hidden scroll-mt-24", className)}
    >
      {title ? (
        <div className={cardHeader}>
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon ? (
              <Icon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            ) : null}
            <div className="min-w-0">
              <h2 className="font-heading text-base font-semibold">{title}</h2>
              {description ? (
                <p className="text-xs text-muted-foreground">{description}</p>
              ) : null}
            </div>
          </div>
          {actions}
        </div>
      ) : null}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Label/value pairs. Empty values are skipped. */
export function DetailList({
  items,
}: {
  items: { label: string; value: ReactNode }[];
}) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
      {items
        .filter(
          (i) => i.value !== null && i.value !== undefined && i.value !== "",
        )
        .map((i) => (
          <div key={i.label} className="contents">
            <dt className="text-muted-foreground">{i.label}</dt>
            <dd className="-mt-2 font-medium break-words sm:mt-0">{i.value}</dd>
          </div>
        ))}
    </dl>
  );
}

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

type StatItem = {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  tone?: "bad" | "warn";
  href?: string;
};

/** One figure on a card; `lead` makes it the page's dark main card. */
export function Stat({
  label,
  value,
  note,
  tone,
  href,
  lead,
  className,
}: StatItem & { lead?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        lead ? heroCard : card,
        "relative min-w-0 px-4 py-4 sm:px-5",
        className,
      )}
    >
      <p
        className={cn(
          "text-[13px] font-medium sm:text-sm",
          lead ? "text-foreground/80" : "text-muted-foreground",
        )}
      >
        {href ? (
          <Link
            href={href}
            className="outline-none after:absolute after:inset-0 after:rounded-[1.125rem] hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
      <p
        className={cn(
          "mt-1.5 font-heading text-lg leading-7 font-semibold tracking-tight tabular-nums sm:text-[1.375rem] sm:leading-8",
          tone === "bad" && "text-destructive",
          tone === "warn" && (lead ? "text-amber-300" : "text-amber-700"),
        )}
      >
        {value}
      </p>
      {note ? (
        <p
          className={cn(
            "mt-0.5 text-[13px]",
            lead ? "text-foreground/75" : "text-muted-foreground",
          )}
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}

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

/** Table wrapper that scrolls sideways on small screens. */
export function TableFrame({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        card,
        "overflow-x-auto border-border/60 in-[.list-card]:rounded-none in-[.list-card]:border-t in-[.list-card]:shadow-none",
      )}
    >
      <table className="w-full min-w-[44rem] max-sm:min-w-[54rem] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_td:first-child]:pl-5 [&_td:last-child]:pr-5 [&_tbody_tr]:border-b [&_tbody_tr]:border-border/60 [&_tbody_tr]:transition-colors [&_tbody_tr:last-child]:border-0 [&_tbody_tr:hover]:bg-[#faf8f8] [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-[13px] [&_th]:font-medium [&_th]:text-muted-foreground [&_th:first-child]:pl-5 [&_th:last-child]:pr-5 [&_thead]:border-b [&_thead]:border-border/60">
        {children}
      </table>
    </div>
  );
}

/** Before sending: names the lines that would print as made in Bangladesh by default. */
export function OriginWarning({
  items,
  editHref,
}: {
  items: { name: string; origin: string | null }[];
  /** Left out when the document can't be edited any more. */
  editHref?: string;
}) {
  const missing = missingOrigin(items);
  if (!missing.length) return null;
  return (
    <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-semibold">Check the country of origin</p>
      <p className="mt-0.5">
        {missing.length === 1 ? "This item has" : "These items have"} none, so
        the customer will see {DEFAULT_ORIGIN} (Bangladesh):
      </p>
      <ul className="mt-1 list-disc pl-5">
        {missing.slice(0, 5).map((item, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <li key={i}>{item.name}</li>
        ))}
        {missing.length > 5 ? <li>and {missing.length - 5} more</li> : null}
      </ul>
      {editHref ? (
        <Link
          href={editHref}
          className="mt-1.5 inline-block font-semibold underline underline-offset-2"
        >
          Edit the items
        </Link>
      ) : null}
    </div>
  );
}

/**
 * The two versions every document has: a PDF with the letterhead, to send, and one without
 * it, to print on the pre-printed pad. `href` is the document's PDF route.
 */
export function PdfButtons({
  href,
  what,
  className = btn,
}: {
  href: string;
  /** The paper's name: "Invoice" gives Invoice PDF and PRINT Invoice. */
  what: string;
  className?: string;
}) {
  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noopener"
        className={className}
        title="With your letterhead, for sending or printing on plain paper"
      >
        <PdfIcon className="size-[18px]" />
        {what} PDF
      </a>
      <a
        href={`${href}?style=pad`}
        target="_blank"
        rel="noopener"
        className={className}
        title="No letterhead, for printing on your pre-printed pad"
      >
        <Printer className="size-4" aria-hidden="true" />
        PRINT {what}
      </a>
    </>
  );
}

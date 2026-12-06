// src/components/admin/ui.tsx
// Small server components shared by the back-office pages.
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { statusTone, toneClass } from "@/lib/admin/labels";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {back ? (
        <Link
          href={back.href}
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {title}
          </h1>
          {description ? (
            <div className="mt-1 text-sm text-muted-foreground">
              {description}
            </div>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: keyof typeof statusTone;
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        toneClass[statusTone[status]],
      )}
    >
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
}) => (
  <span
    className={cn(
      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
      toneClass[tone],
    )}
  >
    {children}
  </span>
);

export function Panel({
  title,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={cn("rounded-2xl border bg-background shadow-xs", className)}
    >
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
          <h2 className="font-heading text-base font-semibold">{title}</h2>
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

/** Status filter as tabs, keeping the search term. */
export function StatusTabs<S extends string>({
  base,
  statuses,
  names,
  counts,
  current,
  q,
}: {
  base: string;
  statuses: readonly S[];
  names: Record<S, string>;
  counts: Partial<Record<S, number>>;
  current?: S;
  q?: string;
}) {
  const all = (Object.values(counts) as (number | undefined)[]).reduce<number>(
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
      aria-label="Filter by status"
      className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      <ul className="flex w-max gap-1 rounded-xl border bg-background p-1">
        {tabs.map((t) => {
          const active = t.key === current;
          return (
            <li key={t.label}>
              <Link
                href={hrefWith(base, { status: t.key, q })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground hover:text-foreground",
                  active &&
                    "bg-primary text-primary-foreground hover:text-primary-foreground",
                )}
              >
                {t.label}
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    active
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground/70",
                  )}
                >
                  {t.count}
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
}: {
  action: string;
  q?: string;
  status?: string;
  placeholder: string;
}) {
  return (
    <search className="w-full sm:max-w-xs">
      <form action={action} className="relative">
        {status ? <input type="hidden" name="status" value={status} /> : null}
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
          className="h-10 w-full rounded-lg border bg-background pr-3 pl-9 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </form>
    </search>
  );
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
  const btn =
    "inline-flex h-9 items-center gap-1 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted aria-disabled:pointer-events-none aria-disabled:opacity-40";
  return (
    <nav
      aria-label="Pages"
      className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground"
    >
      <span>
        Page {page} of {pages} · {total} total
      </span>
      <span className="flex gap-2">
        <Link href={link(page - 1)} aria-disabled={page <= 1} className={btn}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </Link>
        <Link
          href={link(page + 1)}
          aria-disabled={page >= pages}
          className={btn}
        >
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </span>
    </nav>
  );
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="rounded-2xl border border-dashed bg-background px-6 py-14 text-center">
      <p className="font-medium">{title}</p>
      {text ? (
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      ) : null}
    </div>
  );
}

/** Table wrapper that scrolls sideways on small screens. */
export function TableFrame({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border bg-background shadow-xs">
      <table className="w-full min-w-[44rem] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-medium [&_th]:tracking-wide [&_th]:text-muted-foreground [&_th]:uppercase [&_thead]:border-b [&_thead]:bg-muted/40 [&_tbody_tr]:border-b [&_tbody_tr:last-child]:border-0 [&_tbody_tr:hover]:bg-muted/30">
        {children}
      </table>
    </div>
  );
}

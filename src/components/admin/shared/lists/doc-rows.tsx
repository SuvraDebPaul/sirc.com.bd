// src/components/admin/shared/lists/doc-rows.tsx
// Linked documents in a panel (quotations, invoices, deliveries…): number, a line under it,
// and its status or amount. Goes in a Panel with bodyClassName="p-2", or as a DocTab in a
// RecordTabs card.
import Link from "next/link";
import type { ReactNode } from "react";
import { btn } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";
import { NameTile } from "./list-line";

export const DocRows = ({ children }: { children: ReactNode }) => (
  <ul>{children}</ul>
);

/** Clickable anywhere on the row. */
export const DocRow = ({
  href,
  title,
  note,
  children,
}: {
  href: string;
  title: ReactNode;
  note?: ReactNode;
  /** On the right. */
  children?: ReactNode;
}) => (
  <li className="relative flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-[#f9f7f7]">
    <span className="min-w-0">
      <Link
        href={href}
        className="font-semibold tabular-nums outline-none after:absolute after:inset-0 after:rounded-xl hover:text-primary focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        {title}
      </Link>
      {note ? (
        <span className="block text-[13px] text-muted-foreground tabular-nums">
          {note}
        </span>
      ) : null}
    </span>
    <span className="flex shrink-0 items-center gap-3">{children}</span>
  </li>
);

/** One kind of document in its tab: the latest ones, all of them, and a new one. */
export function DocTab({
  rows,
  total,
  empty,
  all,
  add,
  wide,
}: {
  rows: {
    key: string;
    href: string;
    title: string;
    note: string;
    amount?: string;
    /** Its status. */
    status?: ReactNode;
  }[];
  total: number;
  empty: string;
  /** The list page with only these. */
  all: string;
  add?: { href: string; label: string };
  /** Room for longer statuses. */
  wide?: boolean;
}) {
  const more = total > rows.length;
  return (
    <>
      <div className="p-2">
        {rows.length ? (
          <DocRows>
            {rows.map((r) => (
              <DocRow key={r.key} href={r.href} title={r.title} note={r.note}>
                {r.amount ? (
                  <span className="font-semibold tabular-nums">{r.amount}</span>
                ) : null}
                {r.status ? (
                  <span
                    className={cn(
                      "flex justify-end",
                      wide ? "sm:w-44" : "sm:w-28",
                    )}
                  >
                    {r.status}
                  </span>
                ) : null}
              </DocRow>
            ))}
          </DocRows>
        ) : (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {empty}
          </p>
        )}
      </div>
      {add || more ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 px-5 py-3 text-sm">
          {more ? (
            <Link
              href={all}
              className="font-medium text-primary hover:underline"
            >
              See all {total}
            </Link>
          ) : null}
          {add ? (
            <Link href={add.href} className={btn}>
              {add.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/** Something to pick on a page: who, a line about it, the amount, and what picking it does. */
export const PickRow = ({
  href,
  name,
  note,
  amount,
  step,
}: {
  href: string;
  name: string;
  note: ReactNode;
  amount: string;
  step: string;
}) => (
  <li className="group relative flex items-center gap-3.5 rounded-xl px-3 py-3 transition-colors hover:bg-[#f9f7f7]">
    <NameTile name={name} />
    <span className="min-w-0 flex-1">
      <Link
        href={href}
        className="line-clamp-2 text-sm font-semibold outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        {name}
      </Link>
      <span className="mt-0.5 block text-[13px] text-muted-foreground tabular-nums">
        {note}
      </span>
    </span>
    <span className="shrink-0 text-sm font-semibold tabular-nums">
      {amount}
    </span>
    <span
      aria-hidden="true"
      className="inline-flex h-8 shrink-0 items-center rounded-lg border bg-background px-3 text-[13px] font-medium shadow-xs transition-colors group-hover:border-primary/40 group-hover:text-primary max-sm:hidden"
    >
      {step}
    </span>
  </li>
);

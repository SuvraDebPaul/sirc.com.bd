// src/components/admin/overview/parts.tsx
// The cards and small charts the overview is made of.

import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { card } from "@/components/admin/shared/styles";
import type { getOverview } from "@/lib/admin/overview/overview";
import { formatPrice } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";

export type Overview = Awaited<ReturnType<typeof getOverview>>;

export const money = (n: number) =>
  `${n < 0 ? "−" : ""}${formatPrice(Math.abs(n))}`;

export const many = (n: number, one: string, more = `${one}s`) =>
  `${n} ${n === 1 ? one : more}`;

export function Card({
  title,
  note,
  action,
  children,
  className,
}: {
  title: ReactNode;
  note?: ReactNode;
  action?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(card, "flex min-w-0 flex-col", className)}>
      <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0">
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          {note ? (
            <p className="text-sm text-muted-foreground">{note}</p>
          ) : null}
        </div>
        {action ? (
          <Link
            href={action.href}
            className="group/more -mr-2 inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors hover:bg-primary/[0.06] hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            {action.label}
            <ArrowRight
              className="size-3.5 transition-transform group-hover/more:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

/** Up or down on the same days of last month. */
export function Change({
  now,
  before,
  dark,
}: {
  now: number;
  before: number;
  dark?: boolean;
}) {
  if (before <= 0 || now === before) return null;
  const up = now > before;
  const by = Math.round((Math.abs(now - before) / before) * 100);
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex h-5.5 items-center gap-0.5 rounded-full pr-2 pl-1.5 text-xs font-semibold tabular-nums",
        dark
          ? up
            ? "bg-emerald-400/15 text-emerald-300"
            : "bg-destructive/15 text-destructive"
          : up
            ? "bg-emerald-600/10 text-emerald-700"
            : "bg-destructive/[0.08] text-destructive",
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{up ? "Up" : "Down"} </span>
      {by > 999 ? "999%+" : `${by}%`}
    </span>
  );
}

/** Twelve months as small bars, this month picked out; losses hang below the line. */
export function MonthBars({
  values,
  className,
  now,
  past,
}: {
  values: number[];
  className?: string;
  /** Colour of this month's bar, and of the others. */
  now: string;
  past: string;
}) {
  const top = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const span = top - low || 1;
  return (
    <span aria-hidden="true" className={cn("flex gap-[3px]", className)}>
      {values.map((v, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: twelve fixed places
          key={i}
          className="relative flex-1"
        >
          <span
            className={cn(
              "absolute inset-x-0 rounded-[2px]",
              i === values.length - 1 ? now : past,
            )}
            style={{
              top: `${((top - Math.max(0, v)) / span) * 100}%`,
              height: `${(Math.abs(v) / span) * 100}%`,
              minHeight: 2,
            }}
          />
        </span>
      ))}
    </span>
  );
}

/** A small bar with what it stands for and how much. */
export function Meter({
  label,
  value,
  share,
  colour,
  bad,
}: {
  label: string;
  value: number;
  /** 0 to 1. */
  share: number;
  colour: string;
  bad?: boolean;
}) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span aria-hidden="true">{label}</span>
          <span
            className={cn(
              "tabular-nums",
              bad && "font-semibold text-destructive",
            )}
          >
            {money(value)}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <span
            className={cn("block h-full rounded-full", colour)}
            style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }}
          />
        </span>
      </dd>
    </div>
  );
}

export const overlay =
  "outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset";

export function Figure({
  label,
  value,
  href,
  bad,
  note,
  children,
}: {
  label: string;
  value: string;
  href: string;
  bad?: boolean;
  note: ReactNode;
  /** A small picture of the number, at the bottom. */
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        card,
        "relative flex min-w-0 flex-col p-5 transition-shadow hover:shadow-[0_1px_2px_rgb(45_15_12/0.06),0_16px_34px_-14px_rgb(45_15_12/0.24)]",
      )}
    >
      <p className="text-sm font-medium text-muted-foreground">
        <Link href={href} className={overlay}>
          {label}
        </Link>
      </p>
      <p
        className={cn(
          "mt-2 font-heading text-[1.625rem] leading-8 font-semibold tracking-tight whitespace-nowrap tabular-nums",
          bad && "text-destructive",
        )}
      >
        {value}
      </p>
      <p className="mt-2 flex min-h-5.5 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted-foreground">
        {note}
      </p>
      <div className="mt-auto pt-5">{children}</div>
    </section>
  );
}

export const Loading = ({ className }: { className?: string }) => (
  <div
    aria-hidden="true"
    className={cn(
      card,
      "h-full animate-pulse bg-muted/50 motion-reduce:animate-none",
      className,
    )}
  />
);

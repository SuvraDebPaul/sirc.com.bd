// src/components/admin/shared/lists/figure-cards.tsx
// The row of cards above a list: a dark one that splits a count into its parts, and white
// ones with a figure each.
import Link from "next/link";
import type { ReactNode } from "react";
import { card, heroCard } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

export const FigureRow = ({ children }: { children: ReactNode }) => (
  <div className="mb-5 grid gap-3 sm:grid-cols-3 sm:gap-5 min-[87.5rem]:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
    {children}
  </div>
);

export function SplitCard({
  label,
  count,
  figure,
  what,
  parts,
}: {
  label: string;
  count: number;
  /** The count written out, for an amount of money. */
  figure?: string;
  what: ReactNode;
  /** Adding up to the count, with `show` for how the part is written. */
  parts: { n: number; show?: string; text: string; colour: string }[];
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        heroCard,
        "flex min-w-0 flex-col p-5 sm:col-span-3 min-[87.5rem]:col-span-1",
      )}
    >
      <p className="text-sm font-medium text-foreground/80">{label}</p>
      <p
        className={cn(
          "mt-1.5 flex items-baseline gap-x-2.5",
          figure && "flex-wrap",
        )}
      >
        <span
          className={cn(
            "font-heading font-semibold tracking-tight whitespace-nowrap tabular-nums",
            figure ? "text-3xl" : "text-4xl",
          )}
        >
          {figure ?? count}
        </span>
        <span className="text-sm text-foreground/75">{what}</span>
      </p>
      {count && parts.length ? (
        <div className="mt-auto pt-4">
          <span aria-hidden="true" className="flex h-2 gap-0.5">
            {parts.map((p) =>
              p.n ? (
                <span
                  key={p.text}
                  className={cn("rounded-full", p.colour)}
                  style={{ flexGrow: p.n }}
                />
              ) : null,
            )}
          </span>
          <p className="mt-2.5 flex flex-wrap justify-between gap-x-3 text-[13px] text-foreground/80">
            {parts.map((p) => (
              <span key={p.text}>
                <span className="font-semibold text-foreground tabular-nums">
                  {p.show ?? p.n}
                </span>{" "}
                {p.text}
              </span>
            ))}
          </p>
        </div>
      ) : null}
    </section>
  );
}

/** The card's own look, for a button or link around a <Figure>. */
export const figureCard = (chosen: boolean) =>
  cn(
    card,
    "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-5 py-3.5 text-left outline-2 -outline-offset-2 outline-transparent transition-shadow focus-visible:outline-ring sm:flex sm:flex-col sm:items-start sm:p-5 [a&,&:enabled]:hover:shadow-[0_1px_2px_rgb(45_15_12/0.06),0_16px_34px_-14px_rgb(45_15_12/0.24)]",
    chosen && "outline-primary/60",
  );

export const Figure = ({
  label,
  value,
  empty,
  children,
}: {
  label: string;
  value: ReactNode;
  /** Greys the figure. */
  empty?: boolean;
  /** Under the figure. */
  children: ReactNode;
}) => (
  <>
    <span className="text-sm font-medium text-muted-foreground">{label}</span>
    <span
      className={cn(
        "row-span-2 font-heading text-lg font-semibold tracking-tight whitespace-nowrap tabular-nums max-sm:col-start-2 max-sm:row-start-1 sm:mt-2 sm:text-[1.375rem] sm:leading-8",
        empty && "text-muted-foreground/70",
      )}
    >
      {value}
    </span>
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-[13px] text-muted-foreground sm:mt-auto sm:pt-3">
      {children}
    </span>
  </>
);

export const FigureAlert = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full bg-red-600/10 px-2 py-0.5 text-xs font-semibold text-red-700">
    {children}
  </span>
);

/** A figure with nowhere to go. */
export const FigureBox = (figure: Parameters<typeof Figure>[0]) => (
  <div className={figureCard(false)}>
    <Figure {...figure} />
  </div>
);

export const FigureLink = ({
  href,
  current = false,
  ...figure
}: Parameters<typeof Figure>[0] & { href: string; current?: boolean }) => (
  <Link
    href={href}
    aria-current={current ? "page" : undefined}
    className={figureCard(current)}
  >
    <Figure {...figure} />
  </Link>
);

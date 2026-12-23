// src/components/catalog/catalog-hero.tsx
// The header band at the top of category, sub-category and brand pages.
// Props-only (no data fetching) so it can become a page-builder block later.
import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/layout/container";
import { formatCount } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";

export type HeroChip = {
  label: string;
  href: string;
  count?: number;
  active?: boolean;
};
export type HeroStat = { value: number | string; label: string };

type CatalogHeroProps = {
  crumbs: Crumb[];
  /** Icon tile or monogram on the left of the title. */
  badge?: ReactNode;
  eyebrow?: string;
  title: string;
  description?: string;
  stats?: HeroStat[];
  chips?: HeroChip[];
  chipsLabel?: string;
  /** Picture beside the title, e.g. <HeroPicture>. */
  image?: ReactNode;
};

export function CatalogHero({
  crumbs,
  badge,
  eyebrow,
  title,
  description,
  stats = [],
  chips = [],
  chipsLabel = "Browse by type",
  image,
}: CatalogHeroProps) {
  return (
    <section className="relative isolate overflow-hidden border-b bg-muted/40">
      <HeroBackdrop />
      <Container className="py-7 lg:py-10">
        <Breadcrumbs items={crumbs} />

        <div
          className={cn(
            "mt-6 flex flex-col gap-6 lg:mt-8",
            image
              ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-center lg:gap-x-12 lg:gap-y-7"
              : "lg:flex-row lg:items-end lg:justify-between",
          )}
        >
          <div className="flex items-start gap-4 sm:gap-5">
            {badge}
            <div className="min-w-0">
              {eyebrow ? (
                <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
                  {eyebrow}
                </p>
              ) : null}
              <h1 className="mt-1 font-heading text-2xl font-semibold tracking-tight text-balance text-foreground sm:text-3xl lg:text-4xl">
                {title}
              </h1>
              {description ? (
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
                  {description}
                </p>
              ) : null}
            </div>
          </div>

          {image ? (
            <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:-my-4">
              {image}
            </div>
          ) : null}

          {stats.length ? (
            <dl className="flex w-fit shrink-0 self-start divide-x rounded-xl border bg-background/80 shadow-xs backdrop-blur">
              {stats.map((s) => (
                <div key={s.label} className="px-4 py-2.5 sm:px-5">
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    {s.label}
                  </dt>
                  <dd className="font-heading text-lg font-semibold text-foreground tabular-nums sm:text-xl">
                    {typeof s.value === "number"
                      ? formatCount(s.value)
                      : s.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        {chips.length ? (
          <nav aria-label={chipsLabel} className="mt-7 -mb-1">
            <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
              {chips.map((chip) => (
                <li key={chip.href} className="shrink-0">
                  <Link
                    href={chip.href}
                    prefetch={false}
                    aria-current={chip.active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-full border bg-background px-4 text-sm font-medium shadow-xs transition-colors",
                      chip.active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "text-foreground/80 hover:border-primary/40 hover:text-foreground",
                    )}
                  >
                    {chip.label}
                    {chip.count != null ? (
                      <span
                        className={cn(
                          "rounded-full px-1.5 text-[11px] tabular-nums",
                          chip.active
                            ? "bg-primary-foreground/20"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {formatCount(chip.count)}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </Container>
    </section>
  );
}

/** Icon tile used as the hero badge. */
export function HeroIconBadge({ children }: { children: ReactNode }) {
  return (
    <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20 ring-4 ring-primary/10 sm:size-16 [&_svg]:size-7 sm:[&_svg]:size-8">
      {children}
    </span>
  );
}

/** Faint engineering grid + a warm glow in the brand colour. Decorative only. */
export function HeroBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10"
    >
      <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[40px_40px] opacity-50 mask-[linear-gradient(to_left,black,transparent_70%)]" />
      <div className="absolute -top-32 right-[-10%] size-96 rounded-full bg-primary/10 blur-3xl" />
    </div>
  );
}

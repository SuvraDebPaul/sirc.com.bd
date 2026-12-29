// src/components/admin/shared/page/record-hero.tsx
// The dark header of a single record: who it is, its status and main facts, and what can be
// done with it.
import { ChevronLeft, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { NameTile } from "@/components/admin/shared/lists/list-line";
import { btn, heroCard, primary } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

/** Buttons on the dark header. */
export const heroButton = cn(
  btn,
  "h-10 bg-white/10 shadow-none hover:border-white/25 hover:bg-white/15",
);
/** A badge on a dark part: they're made for white, so it gets back a white page's colours. */
export const OnDark = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex rounded-full bg-white [--foreground:oklch(0.145_0_0)] [--muted-foreground:oklch(0.5_0_0)]">
    {children}
  </span>
);
export const heroPrimary = cn(
  primary,
  "bg-white text-[#7d1f1a] shadow-none hover:bg-white/90",
);

export function RecordHero({
  back,
  title,
  image,
  tile,
  badge,
  description,
  actions,
  facts,
}: {
  back?: { href: string; label: string };
  title: string;
  /** In place of the title's first letters. */
  image?: string | null;
  /** In place of the square with either of them. */
  tile?: ReactNode;
  badge: ReactNode;
  description: ReactNode;
  actions: ReactNode;
  facts: { label: string; value: ReactNode }[];
}) {
  return (
    <header className={cn(heroCard, "mb-5 p-5 sm:p-6")}>
      {back ? (
        <Link
          href={back.href}
          className="mb-3 -ml-1.5 inline-flex h-7 items-center gap-1 rounded-lg pr-2.5 pl-1 text-[13px] font-medium text-foreground/75 outline-none transition-colors hover:bg-white/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          {tile ?? (
            <NameTile
              name={title}
              image={image}
              className="size-12 bg-white/12 text-base text-white max-sm:hidden"
            />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="font-heading text-2xl leading-tight font-semibold tracking-tight break-words">
                {title}
              </h1>
              <OnDark>{badge}</OnDark>
            </div>
            <p className="mt-1 text-sm text-foreground/75">{description}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="min-w-0">
            <dt className="text-[13px] text-foreground/65">{f.label}</dt>
            <dd className="mt-0.5 text-sm font-semibold break-words tabular-nums">
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

/** Label and value on one row each, for the narrow column. Empty ones are left out. */
export const Facts = ({
  items,
}: {
  items: { label: string; value: ReactNode }[];
}) => (
  <dl className="-my-2.5 divide-y divide-border/60 text-sm">
    {items
      .filter(
        (i) => i.value !== null && i.value !== undefined && i.value !== "",
      )
      .map((i) => (
        <div key={i.label} className="flex justify-between gap-4 py-2.5">
          <dt className="shrink-0 text-muted-foreground">{i.label}</dt>
          <dd className="min-w-0 text-right font-medium break-words">
            {i.value}
          </dd>
        </div>
      ))}
  </dl>
);

/** Buttons in the hero that nearly every record has. */
export const HeroCall = ({ phone }: { phone: string }) => (
  <a href={`tel:${phone}`} className={heroButton}>
    <Phone className="size-4" aria-hidden="true" />
    Call
  </a>
);

/** Opens WhatsApp with a message ready: `href` comes from whatsappTo(). */
export const HeroWhatsApp = ({ href }: { href: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className={heroButton}
  >
    <MessageCircle className="size-4" aria-hidden="true" />
    WhatsApp
  </a>
);

// src/components/catalog/section-heading.tsx
// Eyebrow + title + intro used by every storefront section. Optional "View all" link on the right.
import { ArrowRight } from "lucide-react";
import Link from "next/link";

export function SectionHeading({
  id,
  eyebrow,
  title,
  text,
  action,
}: {
  id: string;
  eyebrow: string;
  title: string;
  text?: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
          {eyebrow}
        </p>
        <h2
          id={id}
          className="mt-2 font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
        >
          {title}
        </h2>
        {text ? <p className="mt-2 text-muted-foreground">{text}</p> : null}
      </div>
      {action ? (
        <Link
          href={action.href}
          prefetch={false}
          className="group/action inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
        >
          {action.label}
          <ArrowRight
            className="size-4 transition-transform group-hover/action:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      ) : null}
    </div>
  );
}

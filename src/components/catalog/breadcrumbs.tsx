// src/components/catalog/breadcrumbs.tsx
import { ChevronLeft, ChevronRight, House } from "lucide-react";
import Link from "next/link";
import { breadcrumbLd, JsonLd } from "@/components/seo/json-ld";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; href?: string };

/**
 * The last crumb is the current page (no link).
 * Phones get a single "back to parent" link instead of the full trail.
 * Also tells search engines the trail (BreadcrumbList), so results show it.
 */
export function Breadcrumbs({
  items,
  className,
}: {
  items: Crumb[];
  className?: string;
}) {
  const parent = items.length > 1 ? items[items.length - 2] : null;

  return (
    <nav aria-label="Breadcrumb" className={cn("text-sm", className)}>
      {parent?.href ? (
        <Link
          href={parent.href}
          prefetch={false}
          className="inline-flex items-center gap-1 font-medium text-muted-foreground transition-colors hover:text-foreground sm:hidden"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {parent.label}
        </Link>
      ) : null}
      <ol
        className={cn(
          parent?.href ? "hidden sm:flex" : "flex",
          "flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground",
        )}
      >
        <li>
          <Link
            href="/"
            prefetch={false}
            className="relative flex items-center rounded-sm transition-colors before:absolute before:-inset-3 hover:text-foreground"
          >
            <House className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Home</span>
          </Link>
        </li>
        {items.map((item, i) => {
          const current = i === items.length - 1;
          return (
            <li key={item.label} className="flex items-center gap-1.5">
              <ChevronRight
                className="size-3.5 opacity-50"
                aria-hidden="true"
              />
              {item.href && !current ? (
                <Link
                  href={item.href}
                  prefetch={false}
                  className="transition-colors hover:text-foreground"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={current ? "page" : undefined}
                  className="line-clamp-1 font-medium text-foreground"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <JsonLd data={breadcrumbLd(items)} />
    </nav>
  );
}

// src/components/admin/shared/page/page-header.tsx
// The top of a back-office page: title, description and actions.
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { adminSection } from "@/config/admin-nav";
import { cn } from "@/lib/utils";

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

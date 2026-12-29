// src/components/admin/shared/page/panel.tsx
// A titled white card on a record's page, and the label/value pairs inside it.
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { card, cardHeader } from "../styles";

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

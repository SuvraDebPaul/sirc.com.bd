// src/components/admin/shared/page/badges.tsx
// Small coloured labels: a record's status, or anything else with a tone.
import type { ReactNode } from "react";
import { statusTone, toneClass } from "@/lib/admin/shared/labels";
import { cn } from "@/lib/utils";

const badge =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";
const dot = (
  <span
    aria-hidden="true"
    className="size-1.5 shrink-0 rounded-full bg-current opacity-70"
  />
);

export function StatusBadge({
  status,
  label,
}: {
  status: keyof typeof statusTone;
  label: string;
}) {
  return (
    <span className={cn(badge, toneClass[statusTone[status]])}>
      {dot}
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
}) => <span className={cn(badge, toneClass[tone])}>{children}</span>;

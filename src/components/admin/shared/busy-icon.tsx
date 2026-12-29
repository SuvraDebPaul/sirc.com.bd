// src/components/admin/shared/busy-icon.tsx
// The icon at the start of a button: turns into a spinner while the button's work is going on.
import { Loader2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export const BusyIcon = ({
  busy,
  icon: Icon,
  className = "size-4",
}: {
  busy: boolean;
  /** Without one, nothing shows until it's busy. */
  icon?: LucideIcon;
  className?: string;
}) =>
  busy ? (
    <Loader2 className={`${className} animate-spin`} aria-hidden="true" />
  ) : Icon ? (
    <Icon className={className} aria-hidden="true" />
  ) : null;

/** "Loading invoices…" where something comes in after the page. */
export const LoadingLine = ({ children }: { children: ReactNode }) => (
  <p className="flex items-center gap-2 text-sm text-muted-foreground">
    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
    {children}
  </p>
);

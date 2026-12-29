// src/components/admin/shared/problem.tsx
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** What went wrong with a save or upload, read out to screen readers. Nothing when it's empty. */
export const Problem = ({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) =>
  children ? (
    <p role="alert" className={cn("text-sm text-destructive", className)}>
      {children}
    </p>
  ) : null;

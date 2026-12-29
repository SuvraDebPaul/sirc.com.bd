// src/components/admin/shared/chart-tip.tsx
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The figures of one column of a chart, beside it while it's pointed at. */
export const ChartTip = ({
  title,
  rows,
  className,
  style,
}: {
  title: ReactNode;
  rows: { label: string; value: ReactNode; swatch: string }[];
  /** Where it stands. */
  className: string;
  style?: CSSProperties;
}) => (
  <div
    role="tooltip"
    className={cn(
      "pointer-events-none absolute z-10 w-max min-w-36 rounded-lg border bg-background px-3 py-2 text-sm shadow-lg",
      className,
    )}
    style={style}
  >
    <p className="mb-1 text-xs text-muted-foreground">{title}</p>
    {rows.map((r) => (
      <p key={r.label} className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={cn("h-0.5 w-3 rounded-full", r.swatch)}
        />
        <span className="font-semibold tabular-nums">{r.value}</span>
        <span className="text-muted-foreground">{r.label}</span>
      </p>
    ))}
  </div>
);

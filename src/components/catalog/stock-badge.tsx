// src/components/catalog/stock-badge.tsx
import { stockLabel, stockTone } from "@/lib/catalog/format";
import type { StockStatus } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

export function StockBadge({
  status,
  pulse = false,
  className,
}: {
  status: StockStatus;
  /** Soft "live" ping on the dot; used once per page, not in grids. */
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium",
        stockTone[status],
        className,
      )}
    >
      <span className="relative flex size-2">
        {pulse && status === "IN_STOCK" ? (
          <span className="absolute inset-0 animate-ping rounded-full bg-(--dot) opacity-50 motion-reduce:hidden" />
        ) : null}
        <span className="relative size-2 rounded-full bg-(--dot)" />
      </span>
      {stockLabel[status]}
    </span>
  );
}

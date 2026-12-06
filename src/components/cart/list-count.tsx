// src/components/cart/list-count.tsx
// Live count bubble for the header and mobile tab bar. Renders nothing until hydrated or when empty.
"use client";

import { type ListKind, useListCount } from "@/lib/cart/store";
import { cn } from "@/lib/utils";

export function ListCount({
  kind,
  className,
}: {
  kind: ListKind;
  className?: string;
}) {
  const count = useListCount(kind);
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground tabular-nums",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
      <span className="sr-only">
        {kind === "basket" ? " items in basket" : " products in quote list"}
      </span>
    </span>
  );
}

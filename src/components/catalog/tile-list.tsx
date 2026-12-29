// src/components/catalog/tile-list.tsx
// A list of tiles that shows two rows on wide screens until its last tile opens the rest.
// Every tile is in the page's HTML either way, so search engines follow all the links.
"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";

export function TileList({
  children,
  more,
  className,
}: {
  /** <li> elements. */
  children: ReactNode;
  /** Text of the tile that opens the list; leave out when everything fits. */
  more?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const folded = Boolean(more) && !open;
  return (
    <ul
      className={cn(
        className,
        // Four or five columns: seven or nine tiles, then the button
        folded &&
          "lg:max-xl:[&>li:nth-child(n+8):not(:last-child)]:hidden xl:[&>li:nth-child(n+10):not(:last-child)]:hidden",
      )}
    >
      {children}
      {folded ? (
        <li className="hidden lg:block">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex h-full min-h-20 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 text-sm font-semibold text-primary transition-colors hover:border-primary"
          >
            {more}
            <ChevronDown className="size-4" aria-hidden="true" />
          </button>
        </li>
      ) : null}
    </ul>
  );
}

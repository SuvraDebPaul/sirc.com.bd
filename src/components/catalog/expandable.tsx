// src/components/catalog/expandable.tsx
"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Clamps long content (e.g. a 40-row spec sheet) with a soft fade and a toggle.
 * The full content is in the HTML either way, so search engines still read it.
 */
export function Expandable({
  children,
  collapsed = true,
  moreLabel = "Show more",
  lessLabel = "Show less",
}: {
  children: ReactNode;
  /** Pass false when the content is short and needs no toggle. */
  collapsed?: boolean;
  moreLabel?: string;
  lessLabel?: string;
}) {
  const [open, setOpen] = useState(!collapsed);

  if (!collapsed) return <>{children}</>;

  return (
    <div>
      <div
        className={cn(
          "relative",
          !open &&
            "max-h-[36rem] overflow-hidden after:absolute after:inset-x-0 after:bottom-0 after:h-40 after:bg-linear-to-t after:from-background after:to-transparent",
        )}
      >
        {children}
      </div>
      <div className="mt-4 flex justify-center">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-full px-5"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? lessLabel : moreLabel}
          <ChevronDown
            className={cn("transition-transform", open && "rotate-180")}
          />
        </Button>
      </div>
    </div>
  );
}

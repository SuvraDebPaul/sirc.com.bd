// src/components/admin/shared/lists/filter-menu.tsx
// One filter of a list as a small menu of links, next to the search box.
"use client";

import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { DropdownMenu as Menu } from "radix-ui";
import { btn } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

const entry =
  "flex cursor-pointer items-center justify-between gap-4 rounded-lg px-2.5 py-2 outline-none select-none data-highlighted:bg-muted";

export function FilterMenu({
  label,
  options,
}: {
  /** What it filters by, e.g. "Source". */
  label: string;
  /** The first one shows everything. */
  options: {
    label: string;
    current: boolean;
    /** The list as a page of its own… */
    href?: string;
    /** …or changed on the spot. */
    onSelect?: () => void;
  }[];
}) {
  const at = options.findIndex((o) => o.current);
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(
          btn,
          "relative h-10 shrink-0 shadow-none",
          at > 0 && "border-primary/40 bg-primary/[0.05] text-primary",
        )}
      >
        {at > 0 ? (
          <>
            <span className="sr-only">{label}: </span>
            {options[at].label}
          </>
        ) : (
          label
        )}
        <ChevronDown className="size-3.5 opacity-70" aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-48 overflow-y-auto rounded-xl border bg-background p-1.5 text-sm shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1"
        >
          {options.map((o) => {
            const inside = (
              <>
                {o.label}
                {o.current ? (
                  <Check className="size-4 text-primary" aria-hidden="true" />
                ) : null}
              </>
            );
            return o.href ? (
              <Menu.Item key={o.label} asChild>
                <Link
                  href={o.href}
                  aria-current={o.current ? "page" : undefined}
                  className={entry}
                >
                  {inside}
                </Link>
              </Menu.Item>
            ) : (
              <Menu.Item key={o.label} onSelect={o.onSelect} className={entry}>
                {inside}
              </Menu.Item>
            );
          })}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

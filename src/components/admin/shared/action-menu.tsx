// src/components/admin/shared/action-menu.tsx
// A button that opens a small menu of links or actions, e.g. "New" on a customer.
"use client";

import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { DropdownMenu as Menu } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Item = {
  label: string;
  /** A page to open… */
  href?: string;
  /** in a new tab… */
  newTab?: boolean;
  /** …or a file to save, at that address… */
  download?: boolean;
  /** …or something to do. */
  onSelect?: () => void;
  disabled?: boolean;
  danger?: boolean;
  className?: string;
};

const entry =
  "block cursor-pointer rounded-lg px-2.5 py-2 outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-45 data-highlighted:bg-muted";

export function ActionMenu({
  label,
  className,
  items,
  plus = true,
}: {
  label: ReactNode;
  /** The button's look. */
  className: string;
  items: Item[];
  /** The plus sign, for menus that add something. */
  plus?: boolean;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger className={className}>
        {plus ? <Plus className="size-4" aria-hidden="true" /> : null}
        {label}
        <ChevronDown className="size-3.5 opacity-70" aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 min-w-52 rounded-xl border bg-background p-1.5 text-sm shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1"
        >
          {items.map((i) =>
            i.href ? (
              <Menu.Item key={i.label} asChild disabled={i.disabled}>
                {i.download || i.newTab ? (
                  // Not a Link: that would already fetch the file when the menu opens
                  <a
                    href={i.href}
                    target={i.newTab ? "_blank" : undefined}
                    className={entry}
                  >
                    {i.label}
                  </a>
                ) : (
                  <Link href={i.href} className={entry}>
                    {i.label}
                  </Link>
                )}
              </Menu.Item>
            ) : (
              <Menu.Item
                key={i.label}
                onSelect={i.onSelect}
                disabled={i.disabled}
                className={cn(
                  entry,
                  i.danger && "text-destructive",
                  i.className,
                )}
              >
                {i.label}
              </Menu.Item>
            ),
          )}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

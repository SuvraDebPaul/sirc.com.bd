// src/components/admin/shared/lists/more-menu.tsx
// The "…" at the end of a line. It stays open until a change is saved, so a problem can be read.
"use client";

import { Ellipsis } from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { type ReactNode, useState } from "react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { cn } from "@/lib/utils";
import { Problem } from "../problem";
import { useRun } from "../use-run";
import { lineAction } from "./list-line";

export const menuEntry =
  "flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg px-2.5 py-2 outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted";

type Save = () => Promise<{ error?: string } | undefined>;

export function MoreMenu({
  name,
  className,
  children,
}: {
  /** What the line is about, for screen readers. */
  name: string;
  className?: string;
  /** The entries. `save` gives the `onSelect` of one that saves something. */
  children: (
    save: (action: Save) => (e: Event) => void,
    pending: boolean,
  ) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useRun();
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger
        className={lineAction}
        title="More"
        aria-label={`More for ${name}`}
      >
        <BusyIcon busy={pending} icon={Ellipsis} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-busy={pending}
          className={cn(
            "z-50 w-56 rounded-xl border bg-background p-1.5 text-sm shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1",
            className,
          )}
        >
          {children(
            (action) => (e) => {
              e.preventDefault();
              run(action, () => setOpen(false));
            },
            pending,
          )}
          <Problem className="px-2.5 py-2 text-[13px]">{error}</Problem>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

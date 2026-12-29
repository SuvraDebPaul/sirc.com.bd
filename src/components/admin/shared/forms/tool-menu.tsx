// src/components/admin/shared/forms/tool-menu.tsx
// The small buttons above a text, and those that open a list to choose from.
"use client";

import { ChevronDown } from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { type ReactNode, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const look =
  "h-8 shrink-0 rounded-md text-foreground/75 outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-40 [&_svg]:size-4";
const lookOn = "bg-background text-primary shadow-xs";

export const Tool = ({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active}
    disabled={disabled}
    // Keep the text selection while clicking a button
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={cn("grid w-8 place-items-center", look, active && lookOn)}
  >
    {children}
  </button>
);

export type Choice = {
  /** What it's called, also for screen readers. */
  label: string;
  /** Shown instead of the name. */
  face?: ReactNode;
  /** The look of the name. */
  className?: string;
  active?: boolean;
  onChoose: () => void;
};

export function ToolMenu({
  label,
  active,
  choices,
  grid,
  note,
  className,
  children,
}: {
  label: string;
  active?: boolean;
  choices: Choice[];
  /** Small ones beside each other instead of a list. */
  grid?: boolean;
  /** Below them. */
  note?: string;
  /** Of the button. */
  className?: string;
  children: ReactNode;
}) {
  const chosen = useRef<Choice>(null);
  const [open, setOpen] = useState(false);
  const touched = useRef(false);
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger
        // A finger may only be moving the row of buttons: it opens with a tap
        onPointerDown={(e) => {
          touched.current = e.pointerType !== "mouse";
          if (touched.current) e.preventDefault();
        }}
        onClick={() => {
          if (touched.current) setOpen(true);
        }}
        title={label}
        aria-label={label}
        className={cn(
          "inline-flex items-center gap-0.5 px-1.5 data-open:bg-background data-open:text-foreground",
          look,
          active && lookOn,
          className,
        )}
      >
        {children}
        <ChevronDown className="!size-3 opacity-60" aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          // Only now the cursor can go back to the text
          onCloseAutoFocus={(e) => {
            const choice = chosen.current;
            if (!choice) return;
            e.preventDefault();
            chosen.current = null;
            choice.onChoose();
          }}
          className="z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-40 overflow-y-auto rounded-xl border bg-background p-1.5 text-sm shadow-xl outline-none data-open:animate-in data-open:fade-in-0"
        >
          <Menu.Group className={grid ? "grid grid-cols-8" : undefined}>
            {choices.map((choice) => (
              <Menu.Item
                key={choice.label}
                title={grid ? choice.label : undefined}
                aria-label={choice.label}
                textValue={choice.label}
                onSelect={() => {
                  chosen.current = choice;
                }}
                className={cn(
                  "cursor-pointer rounded-lg outline-none select-none data-highlighted:bg-muted",
                  grid
                    ? "grid size-9 place-items-center text-xl leading-none"
                    : "px-2.5 py-1.5",
                  choice.active && "bg-primary/[0.07]",
                  choice.className,
                )}
              >
                {choice.face ?? choice.label}
              </Menu.Item>
            ))}
          </Menu.Group>
          {note ? (
            <p className="border-t px-2 pt-2 pb-1 text-xs text-muted-foreground">
              {note}
            </p>
          ) : null}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

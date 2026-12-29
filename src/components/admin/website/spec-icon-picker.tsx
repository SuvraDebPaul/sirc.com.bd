// src/components/admin/website/spec-icon-picker.tsx
// The icon of a highlight on a slide: a button that opens all icons. "Automatic" (nothing
// saved) goes by the name of the highlight.
"use client";

import { ChevronDown } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import {
  isSpecIconId,
  SPEC_ICON_GROUPS,
  SPEC_ICON_IDS,
  SPEC_ICONS,
  SpecIcon,
} from "@/components/home/spec-icon";
import { cn } from "@/lib/utils";

const choice =
  "rounded-lg outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60";
const chosenChoice = "bg-primary/[0.09] text-primary hover:bg-primary/[0.09]";

export function SpecIconPicker({
  label,
  value,
  name,
  onChange,
}: {
  /** The name of the highlight, for the automatic icon. */
  label: string;
  value?: string;
  /** "highlight 2" */
  name: string;
  onChange: (icon: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = isSpecIconId(value) ? value : undefined;
  const pick = (icon: string | undefined) => {
    onChange(icon);
    setOpen(false);
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={`Icon of ${name}: ${chosen ? SPEC_ICONS[chosen].name : "automatic"}`}
        title="Choose an icon"
        className="flex h-10 items-center gap-1 rounded-lg border bg-background pr-1.5 pl-2.5 text-primary shadow-xs outline-none transition-colors hover:border-foreground/25 focus-visible:ring-4 focus-visible:ring-primary/15"
      >
        <SpecIcon label={label} icon={chosen} className="size-[1.125rem]" />
        <ChevronDown
          className="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          aria-label={`Icons for ${name}`}
          className="z-50 max-h-[min(30rem,var(--radix-popover-content-available-height))] w-76 max-w-[calc(100vw-1.5rem)] space-y-3 overflow-y-auto overscroll-contain rounded-2xl border bg-background p-3 shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1"
        >
          <button
            type="button"
            aria-pressed={!chosen}
            onClick={() => pick(undefined)}
            className={cn(
              choice,
              "flex w-full items-center gap-2.5 px-2 py-2 text-left text-sm font-medium",
              !chosen && chosenChoice,
            )}
          >
            <SpecIcon label={label} className="size-4" />
            Automatic, by the name
          </button>
          {SPEC_ICON_GROUPS.map((group) => (
            <fieldset key={group}>
              <legend className="mb-1 px-1 text-xs text-muted-foreground">
                {group}
              </legend>
              <div className="grid grid-cols-8 gap-0.5">
                {SPEC_ICON_IDS.filter(
                  (id) => SPEC_ICONS[id].group === group,
                ).map((id) => {
                  const { icon: Icon, name: iconName } = SPEC_ICONS[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={chosen === id}
                      aria-label={iconName}
                      title={iconName}
                      onClick={() => pick(id)}
                      className={cn(
                        choice,
                        "grid aspect-square place-items-center",
                        chosen === id && chosenChoice,
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

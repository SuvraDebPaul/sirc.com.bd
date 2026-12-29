// src/components/admin/shared/page/record-tabs.tsx
// A card with tabs: one kind of document at a time, with how many there are of each.
"use client";

import { Tabs } from "radix-ui";
import type { ReactNode } from "react";
import { card } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

export function RecordTabs({
  label,
  start,
  tabs,
}: {
  /** What the tabs are, for screen readers. */
  label: string;
  /** The tab that's open first. */
  start: string;
  tabs: { key: string; label: string; count: number; content: ReactNode }[];
}) {
  return (
    <Tabs.Root defaultValue={start} className={cn(card, "overflow-hidden")}>
      <Tabs.List
        aria-label={label}
        className="flex flex-wrap gap-1 border-b border-border/60 px-3 py-2.5"
      >
        {tabs.map((t) => (
          <Tabs.Trigger
            key={t.key}
            value={t.key}
            className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset data-[state=active]:bg-primary/[0.09] data-[state=active]:text-primary"
          >
            {t.label}
            <span className="text-xs tabular-nums opacity-80">{t.count}</span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((t) => (
        <Tabs.Content
          key={t.key}
          value={t.key}
          className="outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
        >
          {t.content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

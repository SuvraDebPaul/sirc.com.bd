// src/components/catalog/product-tabs.tsx
"use client";

/**
 * The tabbed details section on the product page.
 *
 * - Every panel is rendered on the server and kept in the HTML (forceMount), so search
 *   engines read all of it; inactive panels are only hidden.
 * - The active tab follows the URL hash (#tech-specs), so links like "See all specs"
 *   and shared URLs open the right tab.
 * - The tab bar sticks under the site header while you read.
 */
import { Tabs } from "radix-ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Container } from "@/components/layout/container";
import { cn } from "@/lib/utils";

export type ProductTab = {
  id: string;
  label: string;
  count?: number;
  content: ReactNode;
};

export function ProductTabs({
  tabs,
  aside,
}: {
  tabs: ProductTab[];
  /** Shown at the right end of the tab bar on wide screens (price + CTA). */
  aside?: ReactNode;
}) {
  const [value, setValue] = useState(tabs[0]?.id ?? "");
  const sectionRef = useRef<HTMLElement>(null);

  // Open the tab named in the URL hash, now and whenever the hash changes
  useEffect(() => {
    const ids = new Set(tabs.map((t) => t.id));
    const fromHash = (scroll: boolean) => {
      const id = window.location.hash.slice(1);
      if (!ids.has(id)) return;
      setValue(id);
      if (scroll) sectionRef.current?.scrollIntoView({ behavior: "smooth" });
    };
    fromHash(false);
    const onHash = () => fromHash(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [tabs]);

  const select = (id: string) => {
    setValue(id);
    window.history.replaceState(null, "", `#${id}`);
    // If the bar is stuck and the reader is deep in a long panel, jump back to the top
    const top = sectionRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) sectionRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Product details"
      className="scroll-mt-(--header-h)"
    >
      <Tabs.Root value={value} onValueChange={select}>
        {/* Full-width bar; the Container keeps the tabs aligned with the page content */}
        <div className="sticky top-[calc(var(--header-h)-1px)] z-20 border-y bg-background/90 backdrop-blur">
          <Container className="flex items-center gap-6">
            <Tabs.List
              aria-label="Product information"
              className="-mx-3 flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] sm:-mx-4"
            >
              {tabs.map((tab) => (
                <Tabs.Trigger
                  key={tab.id}
                  value={tab.id}
                  className={cn(
                    "group/tab relative flex h-12 shrink-0 items-center gap-2 px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground sm:px-4",
                    "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:opacity-0 after:transition-opacity",
                    "data-[state=active]:text-foreground data-[state=active]:after:opacity-100",
                    "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  )}
                >
                  {tab.label}
                  {tab.count ? (
                    <span className="rounded-full bg-muted px-1.5 py-px text-[11px] text-muted-foreground tabular-nums transition-colors group-data-[state=active]/tab:bg-primary group-data-[state=active]/tab:text-primary-foreground">
                      {tab.count}
                    </span>
                  ) : null}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            {aside ? (
              <div className="hidden shrink-0 items-center gap-4 xl:flex">
                {aside}
              </div>
            ) : null}
          </Container>
        </div>

        <Container>
          {tabs.map((tab) => (
            <Tabs.Content
              key={tab.id}
              value={tab.id}
              forceMount
              className="min-h-72 pt-8 outline-none data-[state=inactive]:hidden lg:pt-10"
            >
              {tab.content}
            </Tabs.Content>
          ))}
        </Container>
      </Tabs.Root>
    </section>
  );
}

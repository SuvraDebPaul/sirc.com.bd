// src/components/layout/header/mega-nav.tsx
// The menu bar with its large menus. Loaded by main-nav.tsx once the page is ready.
"use client";

import Link from "next/link";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { Container } from "@/components/layout/container";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { buildIndustriesMenu } from "@/config/menus/industries-menu";
import { buildProductsMenu } from "@/config/menus/products-menu";
import { buildSolutionsMenu } from "@/config/menus/solutions-menu";
import { primaryLinks } from "@/config/site";
import type { SiteMenu } from "@/lib/content/site-menu";
import { cn } from "@/lib/utils";
import { MegaMenu } from "./mega-menu";
import { barClass, EntryMark, entryClass, MENU_ENTRIES } from "./nav-entry";
import { ResourcesMenu } from "./resources-menu";

/**
 * Full-width "attached" panel: spans the whole screen (positioned against the sticky
 * header), square corners, bottom border only, no floating outline, no zoom-in
 * (zooming looks detached), and it starts 1px down so it sits right under the
 * header's bottom border. The content inside is boxed by <Container>.
 * `cn` replaces shadcn's matching `group-data-[viewport=false]/navigation-menu:*` classes.
 */
const megaPanel = cn(
  "p-0 md:w-full border-b",
  "group-data-[viewport=false]/navigation-menu:mt-px",
  "group-data-[viewport=false]/navigation-menu:rounded-none",
  "group-data-[viewport=false]/navigation-menu:ring-0",
  "group-data-[viewport=false]/navigation-menu:shadow-xl",
  "group-data-[viewport=false]/navigation-menu:data-open:zoom-in-100",
  "group-data-[viewport=false]/navigation-menu:data-closed:zoom-out-100",
  // Switching between dropdowns: crossfade only. shadcn slides panels 13rem sideways,
  // which pushes a full-width panel past the screen edge → scrollbars flash → page shakes.
  "data-[motion^=from-]:[--tw-enter-translate-x:0]!",
  "data-[motion^=to-]:[--tw-exit-translate-x:0]!",
);

/** A click this soon after hovering opened a menu means "open it", not "close it again". */
const HOVER_CLICK_MS = 600;

/** What each entry opens. */
function panelsFor(
  menu: SiteMenu,
): Record<(typeof MENU_ENTRIES)[number]["label"], ReactNode> {
  const { catalog, solutions, industries, posts, resources } = menu;
  return {
    Products: <MegaMenu menu={buildProductsMenu(catalog)} posts={posts} />,
    Solutions: (
      <MegaMenu menu={buildSolutionsMenu(solutions, catalog)} posts={posts} />
    ),
    Industries: (
      <MegaMenu
        menu={buildIndustriesMenu(industries, catalog, solutions)}
        posts={posts}
      />
    ),
    Resources: <ResourcesMenu {...resources} posts={posts} />,
  };
}

export function MegaNav({ menu }: { menu: SiteMenu }) {
  const panels = useMemo(() => panelsFor(menu), [menu]);
  const [open, setOpen] = useState("");
  const openedAt = useRef(0);
  return (
    <NavigationMenu
      aria-label="Main"
      value={open}
      onValueChange={(value) => {
        if (value) openedAt.current = performance.now();
        setOpen(value);
      }}
      viewport={false}
      delayDuration={80}
      // `static` here, on Radix's list wrapper (inline style, hence `!`) and on each
      // dropdown item lets every panel position against the sticky header (full width).
      className={cn(barClass, "[&>div]:static!")}
    >
      <NavigationMenuList className="gap-0.5">
        {MENU_ENTRIES.map(({ label, icon: Icon, sections }) => (
          <NavigationMenuItem key={label} value={label} className="static">
            <NavigationMenuTrigger
              className={cn(entryClass, Icon && "gap-2 font-semibold")}
              onClick={(e) => {
                // `detail` is 0 for the keyboard, where a second press does close it
                if (
                  e.detail > 0 &&
                  open === label &&
                  performance.now() - openedAt.current < HOVER_CLICK_MS
                )
                  e.preventDefault();
              }}
            >
              {Icon && <Icon className="size-4" aria-hidden="true" />}
              {label}
              <EntryMark sections={sections} />
            </NavigationMenuTrigger>
            <NavigationMenuContent className={megaPanel}>
              {/* Full-width background, content boxed to the same width as the header */}
              <Container className="border-x">{panels[label]}</Container>
            </NavigationMenuContent>
          </NavigationMenuItem>
        ))}

        {primaryLinks.map((link) => (
          <NavigationMenuItem
            key={link.href}
            className={cn(link.wideOnly && "hidden xl:block")}
          >
            <NavigationMenuLink
              asChild
              className={cn(navigationMenuTriggerStyle(), entryClass)}
            >
              <Link href={link.href} prefetch={false}>
                {link.label}
                <EntryMark sections={[link.href.slice(1)]} />
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>

      {/* Dims the page under an open menu (a span: divs in here are made static above); 7.25rem = header height, so it never adds scroll */}
      {open ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-full -z-10 h-[calc(100svh-7.25rem)] animate-in bg-foreground/30 duration-300 fade-in-0"
        />
      ) : null}
    </NavigationMenu>
  );
}

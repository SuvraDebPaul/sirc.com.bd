// src/components/layout/public/header/desktop-nav.tsx
"use client";

import { LayoutGrid, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { type ReactNode, Suspense, useMemo, useRef, useState } from "react";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import {
  buildIndustriesMenu,
  type IndustrySummary,
} from "@/config/menus/industries-menu";
import { buildProductsMenu } from "@/config/menus/products-menu";
import {
  buildSolutionsMenu,
  type SolutionSummary,
} from "@/config/menus/solutions-menu";
import { primaryLinks } from "@/config/site";
import type { CatalogMenuItem } from "@/lib/catalog/menu";
import { cn } from "@/lib/utils";
import { Container } from "../../container";
import { ActiveMark } from "./active-mark";
import { MegaMenu } from "./mega-menu";
import { ResourcesMenu, type ResourcesMenuData } from "./resources-menu";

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

/** Entries of the menu bar: pills, tinted red while open. */
const entry =
  "relative h-10 rounded-full px-3.5 hover:bg-primary/8 hover:text-primary focus:bg-transparent focus:hover:bg-primary/8 data-open:bg-primary/8 data-open:text-primary data-open:hover:bg-primary/8 data-open:focus:bg-primary/8";

/** On the header's bottom edge, 12px below a 40px pill in the 64px row. */
const mark =
  "pointer-events-none absolute inset-x-3.5 -bottom-3 h-0.5 rounded-full bg-primary";

/** A click this soon after hovering opened a menu means "open it", not "close it again". */
const HOVER_CLICK_MS = 600;

/** Dropdowns in menu-bar order. Plain links (Contact) come after, from `primaryLinks`. */
function dropdownsFor(
  catalog: CatalogMenuItem[],
  solutions: SolutionSummary[],
  industries: IndustrySummary[],
  resources: ResourcesMenuData,
): {
  label: string;
  icon?: LucideIcon;
  /** Pages that belong to it, by the first part of their address. */
  sections: string[];
  content: ReactNode;
}[] {
  return [
    {
      label: "Products",
      icon: LayoutGrid,
      sections: ["products", "category", "brand", "product"],
      content: <MegaMenu menu={buildProductsMenu(catalog)} />,
    },
    {
      label: "Solutions",
      sections: ["solutions", "services"],
      content: <MegaMenu menu={buildSolutionsMenu(solutions, catalog)} />,
    },
    {
      label: "Industries",
      sections: ["industries"],
      content: (
        <MegaMenu menu={buildIndustriesMenu(industries, catalog, solutions)} />
      ),
    },
    {
      label: "Resources",
      sections: ["blog", "activities", "gallery"],
      content: <ResourcesMenu {...resources} />,
    },
  ];
}

/**
 * Live data from the database: `catalog` (lib/catalog/menu.ts), `solutions`
 * (lib/content/solutions.ts), `industries` (lib/content/industries.ts) and `resources`
 * (activities and gallery albums, built in site-header.tsx).
 */
export function DesktopNav({
  catalog,
  solutions,
  industries,
  resources,
}: {
  catalog: CatalogMenuItem[];
  solutions: SolutionSummary[];
  industries: IndustrySummary[];
  resources: ResourcesMenuData;
}) {
  const dropdowns = useMemo(
    () => dropdownsFor(catalog, solutions, industries, resources),
    [catalog, solutions, industries, resources],
  );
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
      className="static hidden flex-none justify-start lg:flex [&>div]:static! mx-auto"
    >
      <NavigationMenuList className="gap-0.5">
        {dropdowns.map(({ label, icon: Icon, sections, content }) => (
          <NavigationMenuItem key={label} value={label} className="static">
            <NavigationMenuTrigger
              className={cn(entry, Icon && "gap-2 font-semibold")}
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
              <Suspense fallback={null}>
                <ActiveMark sections={sections} className={mark} />
              </Suspense>
            </NavigationMenuTrigger>
            <NavigationMenuContent className={megaPanel}>
              {/* Full-width background, content boxed to the same width as the header */}
              <Container className="border-x">{content}</Container>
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
              className={cn(navigationMenuTriggerStyle(), entry)}
            >
              <Link href={link.href} prefetch={false}>
                {link.label}
                <Suspense fallback={null}>
                  <ActiveMark
                    sections={[link.href.slice(1)]}
                    className={mark}
                  />
                </Suspense>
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

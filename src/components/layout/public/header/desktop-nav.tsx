// src/components/layout/public/header/desktop-nav.tsx
"use client";

import { LayoutGrid, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useMemo } from "react";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { industriesMenu } from "@/config/menus/industries-menu";
import { buildProductsMenu } from "@/config/menus/products-menu";
import { solutionsMenu } from "@/config/menus/solutions-menu";
import { primaryLinks } from "@/config/site";
import type { CatalogMenuItem } from "@/lib/catalog/menu";
import { cn } from "@/lib/utils";
import { Container } from "../../container";
import { MegaMenu } from "./mega-menu";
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
  "group-data-[viewport=false]/navigation-menu:shadow-lg",
  "group-data-[viewport=false]/navigation-menu:data-open:zoom-in-100",
  "group-data-[viewport=false]/navigation-menu:data-closed:zoom-out-100",
  // Switching between dropdowns: crossfade only. shadcn slides panels 13rem sideways,
  // which pushes a full-width panel past the screen edge → scrollbars flash → page shakes.
  "data-[motion^=from-]:[--tw-enter-translate-x:0]!",
  "data-[motion^=to-]:[--tw-exit-translate-x:0]!",
);

/** Dropdowns in menu-bar order. Plain links (Contact) come after, from `primaryLinks`. */
function dropdownsFor(
  catalog: CatalogMenuItem[],
): { label: string; icon?: LucideIcon; content: ReactNode }[] {
  return [
    {
      label: "Products",
      icon: LayoutGrid,
      content: <MegaMenu menu={buildProductsMenu(catalog)} />,
    },
    { label: "Solutions", content: <MegaMenu menu={solutionsMenu} /> },
    { label: "Industries", content: <MegaMenu menu={industriesMenu} /> },
    { label: "Resources", content: <ResourcesMenu /> },
  ];
}

/** `catalog`: live categories from the database (lib/catalog/menu.ts). */
export function DesktopNav({ catalog }: { catalog: CatalogMenuItem[] }) {
  const dropdowns = useMemo(() => dropdownsFor(catalog), [catalog]);
  return (
    <NavigationMenu
      aria-label="Main"
      viewport={false}
      delayDuration={80}
      // `static` here, on Radix's list wrapper (inline style, hence `!`) and on each
      // dropdown item lets every panel position against the sticky header (full width).
      className="static hidden flex-none justify-start lg:flex [&>div]:static! mx-auto"
    >
      <NavigationMenuList className="gap-0.5">
        {dropdowns.map(({ label, icon: Icon, content }) => (
          <NavigationMenuItem key={label} className="static">
            <NavigationMenuTrigger
              className={cn(Icon && "gap-2 font-semibold")}
            >
              {Icon && <Icon className="size-4" aria-hidden="true" />}
              {label}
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
              className={navigationMenuTriggerStyle()}
            >
              <Link href={link.href} prefetch={false}>
                {link.label}
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}

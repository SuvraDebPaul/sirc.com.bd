// src/components/layout/header/nav-entry.tsx
// The entries of the menu bar and their looks, shared by the plain bar (main-nav.tsx) and the
// one with the large menus (mega-nav.tsx), so changing from one to the other can't be seen.
import { LayoutGrid, type LucideIcon } from "lucide-react";
import { Suspense } from "react";
import { ActiveMark } from "./active-mark";

/** Entries that open a menu, in order. Plain links (Contact) come after, from `primaryLinks`. */
export const MENU_ENTRIES = [
  {
    label: "Products",
    href: "/products",
    icon: LayoutGrid as LucideIcon | undefined,
    // Pages that belong to it, by the first part of their address
    sections: ["products", "category", "brand", "product"],
  },
  {
    label: "Solutions",
    href: "/solutions",
    icon: undefined,
    sections: ["solutions", "services"],
  },
  {
    label: "Industries",
    href: "/industries",
    icon: undefined,
    sections: ["industries"],
  },
  {
    label: "Resources",
    href: "/blog",
    icon: undefined,
    sections: ["blog", "activities", "gallery"],
  },
] as const;

/** Entries of the menu bar: pills, tinted red while open. */
export const entryClass =
  "relative h-10 rounded-full px-3.5 hover:bg-primary/8 hover:text-primary focus:bg-transparent focus:hover:bg-primary/8 data-open:bg-primary/8 data-open:text-primary data-open:hover:bg-primary/8 data-open:focus:bg-primary/8";

/** The bar itself: hidden on phones, which have the menu button instead. */
export const barClass = "static mx-auto hidden flex-none justify-start lg:flex";

/** The red line on the header's bottom edge, 12px below a 40px pill in the 64px row. */
export function EntryMark({ sections }: { sections: readonly string[] }) {
  return (
    <Suspense fallback={null}>
      <ActiveMark
        sections={sections}
        className="pointer-events-none absolute inset-x-3.5 -bottom-3 h-0.5 rounded-full bg-primary"
      />
    </Suspense>
  );
}

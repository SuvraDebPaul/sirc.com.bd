// src/components/catalog/category-icon.tsx
// A category's icon by slug, anywhere on the storefront. The names come from the database via
// <CategoryIconsProvider> (set up around every page in layout/site-frame.tsx).
"use client";

import { type ComponentProps, createContext, type ReactNode, use } from "react";
import { NamedIcon } from "@/components/icons/named-icon";

/** slug -> icon name. */
const IconNames = createContext<Record<string, string>>({});

export function CategoryIconsProvider({
  icons,
  children,
}: {
  icons: Record<string, string>;
  children: ReactNode;
}) {
  return <IconNames value={icons}>{children}</IconNames>;
}

export function CategoryIcon({
  slug,
  ...props
}: Omit<ComponentProps<typeof NamedIcon>, "name"> & { slug: string }) {
  return <NamedIcon name={use(IconNames)[slug] ?? "Boxes"} {...props} />;
}

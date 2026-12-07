// src/components/catalog/category-icon.tsx
// A category's icon by slug, anywhere on the storefront. Icons picked in the back office
// come from the database via <CategoryIconsProvider> (set up in the public layout); the
// original categories fall back to their built-in icon, new ones to a generic box.
"use client";

import type { LucideProps } from "lucide-react";
import { createContext, type ReactNode, useContext } from "react";
import { categoryIcon } from "@/config/category-icons";

/** slug -> icon name, for categories that have one picked. */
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
}: LucideProps & { slug: string }) {
  const names = useContext(IconNames);
  const Icon = categoryIcon(slug, names[slug]);
  return <Icon aria-hidden="true" {...props} />;
}

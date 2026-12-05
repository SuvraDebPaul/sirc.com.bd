// src/components/catalog/category-icon.tsx
// Category icons live in config/catalog-menu.ts (the menu's source of truth).
// This looks one up by slug so pages and client components can share it.
import type { LucideIcon, LucideProps } from "lucide-react";
import { Boxes } from "lucide-react";
import { catalogMenu } from "@/config/catalog-menu";

const icons = new Map<string, LucideIcon>(
  catalogMenu.map((c) => [c.slug, c.icon]),
);

export const categoryIcon = (slug: string): LucideIcon =>
  icons.get(slug) ?? Boxes;

export function CategoryIcon({
  slug,
  ...props
}: LucideProps & { slug: string }) {
  const Icon = categoryIcon(slug);
  return <Icon aria-hidden="true" {...props} />;
}

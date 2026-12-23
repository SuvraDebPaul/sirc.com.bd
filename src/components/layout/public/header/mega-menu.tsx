// src/components/layout/public/header/mega-menu.tsx
"use client";

import { ArrowRight, ArrowUpRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { BrandLogoMark } from "@/components/catalog/brand-logo";
import { useLivePosts } from "@/components/content/live-posts";
import { NavigationMenuLink } from "@/components/ui/navigation-menu";
import { type MenuFeature, resolveStory } from "@/config/menu-features";
import type { MegaGroup, MegaMenuConfig } from "@/config/menus/types";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

/** Square, full-width rows inside the panel (the shadcn link is rounded by default). */
export const rowLink =
  "rounded-none px-5 in-data-[slot=navigation-menu-content]:rounded-none";

/**
 * Three-column mega menu shared by Products, Solutions and Industries.
 * Column 1 lists the groups; hovering or focusing one fills columns 2 and 3.
 */
export function MegaMenu({ menu }: { menu: MegaMenuConfig }) {
  const [activeSlug, setActiveSlug] = useState(menu.groups[0].slug);
  const active =
    menu.groups.find((g) => g.slug === activeSlug) ?? menu.groups[0];

  return (
    // A definite height (not just max-h) + a 0-min row lets each column scroll on its own.
    // 7.5rem ≈ header height, so the panel never runs past the bottom of the screen.
    <div className="grid h-[min(42rem,calc(100svh-9rem))] grid-cols-3 grid-rows-[minmax(0,1fr)] divide-x">
      <Column title={menu.groupsTitle}>
        <GroupList
          groups={menu.groups}
          active={active}
          onActivate={setActiveSlug}
        />
      </Column>

      <Column
        title={active.name}
        action={
          <NavigationMenuLink
            asChild
            className="shrink-0 p-0 text-xs text-primary hover:bg-transparent hover:underline focus:bg-transparent"
          >
            <Link href={active.href} prefetch={false}>
              View all{active.count ? ` ${active.count.toLocaleString()}` : ""}
              <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          </NavigationMenuLink>
        }
      >
        <ItemList group={active} />
      </Column>

      <Column
        title={menu.featuredTitle}
        footer={<FooterLink link={active.footer} />}
      >
        <div className="flex h-full flex-col">
          <HighlightCard feature={active.featured.highlight} />
          <StoryCard feature={active.featured.story} />
        </div>
      </Column>
    </div>
  );
}

/* ---------- building blocks ---------- */

export function Column({
  title,
  action,
  footer,
  children,
}: {
  title: string;
  action?: ReactNode;
  /** Pinned below the scrolling area, so it is always visible. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-5 text-sm text-muted-foreground">
        <h3 className="truncate font-normal">{title}</h3>
        {action}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      {footer && <div className="shrink-0 border-t">{footer}</div>}
    </section>
  );
}

function GroupList({
  groups,
  active,
  onActivate,
}: {
  groups: MegaGroup[];
  active: MegaGroup;
  onActivate: (slug: string) => void;
}) {
  return (
    <ul>
      {groups.map((group) => {
        const Icon = group.icon;
        const isActive = group.slug === active.slug;
        return (
          <li key={group.slug} className="border-b last:border-b-0">
            <NavigationMenuLink
              asChild
              active={isActive}
              className={cn(rowLink, "gap-3 py-2 data-[active=true]:bg-muted")}
            >
              <Link
                href={group.href}
                prefetch={false}
                onMouseEnter={() => onActivate(group.slug)}
                onFocus={() => onActivate(group.slug)}
              >
                <Icon className="size-4 text-primary" aria-hidden="true" />
                <span className="flex-1 truncate">{group.name}</span>
                {group.count ? (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {group.count}
                  </span>
                ) : null}
                <ChevronRight
                  className={cn(
                    "size-3.5 text-muted-foreground transition-opacity",
                    isActive ? "opacity-100" : "opacity-0",
                  )}
                  aria-hidden="true"
                />
              </Link>
            </NavigationMenuLink>
          </li>
        );
      })}
    </ul>
  );
}

function ItemList({ group }: { group: MegaGroup }) {
  return (
    <>
      <ul>
        {group.items.map((item) => (
          <li key={item.href} className="border-b">
            <NavigationMenuLink asChild className={cn(rowLink, "py-2")}>
              <Link href={item.href} prefetch={false}>
                <span className="flex-1 truncate">{item.label}</span>
                {item.count ? (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {item.count}
                  </span>
                ) : null}
              </Link>
            </NavigationMenuLink>
          </li>
        ))}
      </ul>

      {group.chips && group.chips.links.length > 0 && (
        <div className="px-5 py-4">
          <p className="mb-2 text-xs text-muted-foreground">
            {group.chips.title}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {group.chips.links.map((chip) => (
              <NavigationMenuLink
                key={chip.href}
                asChild
                className="gap-1 rounded-sm bg-muted px-2 py-0.5 text-xs hover:bg-muted/70"
              >
                <Link href={chip.href} prefetch={false}>
                  <BrandLogoMark logo={chip.image} />
                  {chip.label}
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </Link>
              </NavigationMenuLink>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** Pinned footer of the Featured column. */
function FooterLink({ link }: { link: MegaGroup["footer"] }) {
  return (
    <NavigationMenuLink
      asChild
      className={cn(rowLink, "items-start gap-3 py-4")}
    >
      <Link href={link.href} prefetch={false}>
        <ArrowRight
          className="mt-0.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <span className="flex flex-col">
          <span className="font-medium">{link.title}</span>
          <span className="text-xs text-muted-foreground">
            {link.description}
          </span>
        </span>
      </Link>
    </NavigationMenuLink>
  );
}

/** Brand-coloured card: the main thing we want to promote for this group. */
function HighlightCard({ feature }: { feature: MenuFeature }) {
  return (
    <NavigationMenuLink
      asChild
      className={cn(
        rowLink,
        "group block bg-primary py-5 text-primary-foreground hover:bg-primary/90 focus:bg-primary/90",
      )}
    >
      <Link href={feature.href} prefetch={false}>
        <span className="flex items-center justify-between">
          <span className="rounded-sm bg-primary-foreground/15 px-2 py-0.5 text-xs font-medium">
            {feature.kind}
          </span>
          <ArrowUpRight
            className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </span>
        <span className="mt-4 block text-base leading-snug font-semibold">
          {feature.title}
        </span>
        <span className="mt-1 block text-sm text-primary-foreground/80">
          {feature.description}
        </span>
      </Link>
    </NavigationMenuLink>
  );
}

/**
 * Large editorial card: a guide that helps the buyer choose. Its cover keeps its
 * 16:9 shape and gives up height on short screens, so the title below stays visible.
 */
function StoryCard({ feature: authored }: { feature: MenuFeature }) {
  const feature = resolveStory(authored, useLivePosts());
  return (
    <NavigationMenuLink
      asChild
      className={cn(
        rowLink,
        "group flex min-h-0 flex-1 flex-col items-stretch gap-0 py-5 hover:bg-muted/60",
      )}
    >
      <Link href={feature.href} prefetch={false}>
        <span className="flex items-center justify-between">
          <span className="rounded-sm bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            {feature.kind}
          </span>
          <ArrowUpRight
            className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </span>
        {feature.image && (
          <span className="relative mt-4 block aspect-video min-h-28 shrink overflow-hidden rounded-sm border bg-muted">
            {/* biome-ignore lint/performance/noImgElement: sized by Cloudinary */}
            <img
              // A new element per article, so the last cover never shows under a new title
              key={feature.image}
              src={
                isCloudinaryUrl(feature.image)
                  ? cloudinaryLoader({
                      src: feature.image,
                      width: 960,
                      quality: undefined,
                    })
                  : feature.image
              }
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
          </span>
        )}
        <span
          className={cn(
            feature.image ? "mt-4" : "mt-6",
            "block font-heading text-xl leading-tight font-semibold tracking-tight",
          )}
        >
          {feature.title}
        </span>
        <span className="mt-2 block text-sm text-muted-foreground">
          {feature.description}
        </span>
      </Link>
    </NavigationMenuLink>
  );
}

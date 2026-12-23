// src/components/layout/public/header/mega-menu.tsx
"use client";

import { ArrowRight, ArrowUpRight, ChevronRight, Package } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { BrandLogoMark } from "@/components/catalog/brand-logo";
import {
  pictureGround,
  ShowcasePicture,
} from "@/components/catalog/showcase-picture";
import { useLivePosts } from "@/components/content/live-posts";
import { NavigationMenuLink } from "@/components/ui/navigation-menu";
import { type MenuFeature, resolveStory } from "@/config/menu-features";
import type { MegaGroup, MegaLink, MegaMenuConfig } from "@/config/menus/types";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

/** Rounded rows and cards inside the panels (the shadcn link sets its own radius there). */
export const rowLink =
  "rounded-xl in-data-[slot=navigation-menu-content]:rounded-xl hover:bg-primary/6 focus:bg-primary/6";
export const cardLink =
  "rounded-2xl in-data-[slot=navigation-menu-content]:rounded-2xl";

/** How long the pointer rests on a group before it opens, so crossing the list doesn't. */
const REST_MS = 90;

/**
 * Three-column mega menu shared by Products, Solutions and Industries.
 * Column 1 lists the groups; hovering or focusing one fills columns 2 and 3.
 */
export function MegaMenu({ menu }: { menu: MegaMenuConfig }) {
  // Opens at the group whose page the visitor is on, else at the first
  const pathname = usePathname();
  const [activeSlug, setActiveSlug] = useState(
    () =>
      menu.groups.find(
        (g) => pathname === g.href || pathname.startsWith(`${g.href}/`),
      )?.slug,
  );
  const active =
    menu.groups.find((g) => g.slug === activeSlug) ?? menu.groups[0];
  if (!active) return null;

  return (
    // A definite height (not just max-h) + a 0-min row lets each column scroll on its own.
    // 9rem ≈ header height and a margin, so the panel never runs past the bottom of the screen.
    <div className="grid h-[min(42.5rem,calc(100svh-9rem))] grid-cols-[minmax(0,3.2fr)_minmax(0,5.1fr)_minmax(0,3.7fr)] grid-rows-[minmax(0,1fr)]">
      <Column
        title={menu.groupsTitle}
        className="border-r bg-muted/40"
        footer={
          <NavigationMenuLink
            asChild
            className={cn(
              rowLink,
              "group m-2 justify-between px-3 font-semibold text-primary",
            )}
          >
            <Link href={menu.all.href} prefetch={false}>
              {menu.all.label}
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </NavigationMenuLink>
        }
      >
        <GroupList
          groups={menu.groups}
          active={active}
          onActivate={setActiveSlug}
        />
      </Column>

      <section className="flex min-h-0 flex-col p-3">
        <GroupBand group={active} />
        <ItemList key={active.slug} group={active} />
      </section>

      <Column
        title={menu.featuredTitle}
        className="border-l"
        footer={<FooterLink link={active.footer} />}
      >
        <div
          key={active.slug}
          className="flex h-full animate-in flex-col gap-3 px-3 pt-0.5 pb-3 duration-300 fade-in-0"
        >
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
  className,
  children,
}: {
  title: string;
  action?: ReactNode;
  /** Pinned below the scrolling area, so it is always visible. */
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 px-5">
        <h3 className="flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground/80">
          <span
            aria-hidden="true"
            className="h-0.5 w-4 shrink-0 rounded-full bg-amber-500"
          />
          <span className="truncate">{title}</span>
        </h3>
        {action}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
        {children}
      </div>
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
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ul className="space-y-0.5 px-2 pb-2">
      {groups.map((group) => {
        const Icon = group.icon;
        const isActive = group.slug === active.slug;
        return (
          <li key={group.slug}>
            <NavigationMenuLink
              asChild
              active={isActive}
              className={cn(
                rowLink,
                "gap-2.5 px-2 py-1 data-[active=true]:bg-background data-[active=true]:font-semibold data-[active=true]:shadow-sm data-[active=true]:ring-1 data-[active=true]:ring-primary/12 data-[active=true]:hover:bg-background data-[active=true]:focus:bg-background",
              )}
            >
              <Link
                href={group.href}
                prefetch={false}
                onMouseEnter={() => {
                  clearTimeout(timer.current);
                  timer.current = setTimeout(
                    () => onActivate(group.slug),
                    REST_MS,
                  );
                }}
                onMouseLeave={() => clearTimeout(timer.current)}
                onFocus={() => onActivate(group.slug)}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-lg transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "bg-primary/8 text-primary",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="line-clamp-2 flex-1 leading-[1.05rem]">
                  {group.name}
                </span>
                {group.count ? (
                  <span className="text-xs font-normal text-muted-foreground tabular-nums">
                    {group.count}
                  </span>
                ) : null}
                <ChevronRight
                  className={cn(
                    "hidden size-3.5 text-primary transition-opacity xl:block",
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

/** Top of column 2: the group's name, a line about it and a line-up of its instruments. */
function GroupBand({ group }: { group: MegaGroup }) {
  return (
    <NavigationMenuLink
      asChild
      className={cn(
        cardLink,
        "group relative block shrink-0 overflow-hidden border border-primary/10 p-0 hover:border-primary/25",
        pictureGround,
      )}
    >
      <Link href={group.href} prefetch={false}>
        <span
          key={group.slug}
          className="flex h-32 animate-in items-center gap-3 pr-3 pl-5 duration-300 fade-in-0"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="line-clamp-2 font-heading text-lg leading-tight xl:text-xl font-bold tracking-tight text-balance">
              {group.name}
            </span>
            {group.summary && !group.count ? (
              <span className="mt-1 line-clamp-2 text-xs leading-[1.1rem] text-foreground/65">
                {group.summary}
              </span>
            ) : null}
            <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              {group.count
                ? `View all ${group.count.toLocaleString()}`
                : "View details"}
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </span>
          {group.picture ? (
            <span className="block h-28 w-[42%] shrink-0 self-end pb-1.5">
              <ShowcasePicture
                picture={group.picture}
                sizes="240px"
                className="object-bottom transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </span>
          ) : null}
        </span>
      </Link>
    </NavigationMenuLink>
  );
}

function ItemList({ group }: { group: MegaGroup }) {
  const withPhotos = group.items.some((item) => item.image);
  return (
    <div className="mt-2 flex min-h-0 flex-1 animate-in flex-col overflow-y-auto duration-300 [scrollbar-width:thin] fade-in-0">
      <ul className="grid grid-cols-2 gap-x-2 gap-y-0.5">
        {group.items.map((item) => (
          <li key={item.href} className="min-w-0">
            <NavigationMenuLink
              asChild
              className={cn(
                rowLink,
                "group/item h-full gap-2.5 px-2",
                withPhotos ? "py-1" : "min-h-9 py-1.5",
              )}
            >
              <Link href={item.href} prefetch={false}>
                {withPhotos ? <ItemPhoto src={item.image} /> : <ItemDot />}
                <span className="line-clamp-2 min-w-0 flex-1 leading-[1.15rem] transition-colors group-hover/item:text-primary">
                  {item.label}
                </span>
                {item.count ? (
                  <span className="hidden text-xs text-muted-foreground tabular-nums xl:inline">
                    {item.count}
                  </span>
                ) : null}
              </Link>
            </NavigationMenuLink>
          </li>
        ))}
      </ul>

      {group.chips && group.chips.links.length > 0 && (
        <div className="mt-auto px-2 pt-3">
          <div className="flex flex-wrap items-center gap-1.5 border-t pt-3">
            <p className="mr-1 text-xs text-muted-foreground">
              {group.chips.title}
            </p>
            {group.chips.links.map((chip) => (
              <Chip key={chip.href} chip={chip} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** A sub-category's product photo on white, or a plain icon without one. */
function ItemPhoto({ src }: { src?: string | null }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white transition-colors group-hover/item:border-primary/30">
      {src ? (
        // biome-ignore lint/performance/noImgElement: sized by Cloudinary
        <img
          src={
            isCloudinaryUrl(src)
              ? cloudinaryLoader({ src, width: 96, quality: undefined })
              : src
          }
          alt=""
          width={36}
          height={36}
          decoding="async"
          className="size-full object-contain p-0.5"
        />
      ) : (
        <Package
          className="size-4 text-muted-foreground/50"
          aria-hidden="true"
        />
      )}
    </span>
  );
}

const ItemDot = () => (
  <span
    aria-hidden="true"
    className="size-1.5 shrink-0 rounded-full bg-primary/30 transition-colors group-hover/item:bg-primary"
  />
);

function Chip({ chip }: { chip: MegaLink }) {
  return (
    <NavigationMenuLink
      asChild
      className="gap-1 rounded-full border bg-background px-2.5 py-0.5 text-xs in-data-[slot=navigation-menu-content]:rounded-full hover:border-primary/40 hover:bg-primary/6 hover:text-primary"
    >
      <Link href={chip.href} prefetch={false}>
        <BrandLogoMark logo={chip.image} />
        {chip.label}
      </Link>
    </NavigationMenuLink>
  );
}

/** Pinned footer of the Featured column. */
function FooterLink({ link }: { link: MegaGroup["footer"] }) {
  return (
    <NavigationMenuLink
      asChild
      className={cn(rowLink, "group m-2 gap-3 px-3 py-2")}
    >
      <Link href={link.href} prefetch={false}>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/8 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
          <ArrowRight className="size-4" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{link.title}</span>
          <span className="truncate text-xs text-muted-foreground">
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
        cardLink,
        "group block shrink-0 bg-primary p-4 text-primary-foreground hover:bg-primary/92 focus:bg-primary/92",
      )}
    >
      <Link href={feature.href} prefetch={false}>
        <span className="flex items-center justify-between">
          <span className="rounded-full bg-primary-foreground/15 px-2.5 py-0.5 text-xs font-medium">
            {feature.kind}
          </span>
          <CardArrow />
        </span>
        <span className="mt-3 block text-base leading-snug font-semibold">
          {feature.title}
        </span>
        <span className="mt-0.5 block text-sm text-primary-foreground/80">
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
  return <CoverCard {...resolveStory(authored, useLivePosts())} />;
}

export function CoverCard({
  kind,
  title,
  description,
  href,
  image,
}: Omit<MenuFeature, "kind"> & { kind: string }) {
  return (
    <NavigationMenuLink
      asChild
      className={cn(
        cardLink,
        "group flex min-h-0 flex-1 flex-col items-stretch gap-0 border bg-card p-3 hover:border-primary/25 hover:bg-primary/4 focus:bg-primary/4",
      )}
    >
      <Link href={href} prefetch={false}>
        {image && (
          <span className="relative mb-3 block aspect-video min-h-24 shrink overflow-hidden rounded-xl border bg-muted">
            {/* biome-ignore lint/performance/noImgElement: sized by Cloudinary */}
            <img
              // A new element per article, so the last cover never shows under a new title
              key={image}
              src={
                isCloudinaryUrl(image)
                  ? cloudinaryLoader({
                      src: image,
                      width: 800,
                      quality: undefined,
                    })
                  : image
              }
              alt=""
              className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </span>
        )}
        <span className="self-start rounded-full bg-primary/8 px-2.5 py-0.5 text-xs font-medium text-primary">
          {kind}
        </span>
        <span className="mt-2 line-clamp-3 font-heading text-lg leading-snug font-semibold tracking-tight">
          {title}
        </span>
        <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">
          {description}
        </span>
        <span className="mt-auto flex items-center gap-1.5 pt-3 text-sm font-semibold text-primary">
          Read the {kind.toLowerCase()}
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </Link>
    </NavigationMenuLink>
  );
}

const CardArrow = () => (
  <ArrowUpRight
    className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
    aria-hidden="true"
  />
);

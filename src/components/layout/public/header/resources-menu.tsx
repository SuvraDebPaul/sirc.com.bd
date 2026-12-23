// src/components/layout/public/header/resources-menu.tsx
"use client";

import { ArrowRight, ImageIcon } from "lucide-react";
import Link from "next/link";
import { useLivePosts } from "@/components/content/live-posts";
import { NavigationMenuLink } from "@/components/ui/navigation-menu";
import {
  type GalleryAlbumLink,
  type ResourceItem,
  resourcesMenu,
} from "@/config/menus/resources-menu";
import { thumbUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";
import { Column, CoverCard, rowLink } from "./mega-menu";

/** Built on the server (site-header.tsx) from published activities and albums. */
export type ResourcesMenuData = {
  activities: ResourceItem[];
  albums: GalleryAlbumLink[];
};

/**
 * Resources dropdown: the newest article as a large card | more articles | activities,
 * with the gallery below them. Same Column, row and card styles as the other mega menus.
 */
export function ResourcesMenu({
  activities: items,
  albums,
}: ResourcesMenuData) {
  const { blog, activities, gallery } = resourcesMenu;
  const { latest, covers } = useLivePosts();
  const [newest, ...posts]: ResourceItem[] = latest.map((p) => ({
    title: p.title,
    meta: `${p.category} · ${p.readMinutes} min read`,
    href: `/blog/${p.slug}`,
    image: covers[p.slug] ?? null,
  }));

  return (
    <div className="grid grid-cols-[minmax(0,4fr)_minmax(0,4fr)_minmax(0,3.6fr)]">
      <Column title="Latest guide" className="border-r bg-muted/40">
        {newest ? (
          <div className="flex h-full flex-col px-3 pt-0.5 pb-3">
            <CoverCard
              kind="Guide"
              title={newest.title}
              description={newest.meta}
              href={newest.href}
              image={newest.image}
            />
          </div>
        ) : (
          <Empty>Articles are on their way.</Empty>
        )}
      </Column>

      <Column
        title={`More from the ${blog.title.toLowerCase()}`}
        action={<ViewAll href={blog.href} label="All posts" />}
      >
        {posts.length ? (
          <ItemRows items={posts} />
        ) : (
          <Empty>More articles are on their way.</Empty>
        )}
      </Column>

      <Column
        title={activities.title}
        className="border-l"
        action={<ViewAll href={activities.href} label="All activities" />}
        footer={
          <div className="px-5 py-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xs font-semibold text-foreground/80">
                {gallery.title}
              </h3>
              <ViewAll href={gallery.href} label="Open gallery" />
            </div>
            {albums.length > 0 && (
              <div className="mt-2 grid grid-cols-4 gap-2">
                {albums.map((album) => (
                  <AlbumTile key={album.href} album={album} />
                ))}
              </div>
            )}
          </div>
        }
      >
        {items.length ? (
          <ItemRows items={items} />
        ) : (
          <Empty>Write-ups are on their way.</Empty>
        )}
      </Column>
    </div>
  );
}

const Empty = ({ children }: { children: string }) => (
  <p className="px-5 py-2 text-sm text-muted-foreground">{children}</p>
);

function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <NavigationMenuLink
      asChild
      className="shrink-0 p-0 text-xs text-primary hover:bg-transparent hover:underline focus:bg-transparent"
    >
      <Link href={href} prefetch={false}>
        {label}
        <ArrowRight className="size-3" aria-hidden="true" />
      </Link>
    </NavigationMenuLink>
  );
}

/**
 * Cover thumbnail, title and grey meta line, one row per item (blog posts and activities).
 * A list where nothing has a cover yet stays text only.
 */
function ItemRows({ items }: { items: ResourceItem[] }) {
  const withCovers = items.some((item) => item.image);
  return (
    <ul className="space-y-0.5 px-2 pb-3">
      {items.map((item) => (
        <li key={item.href}>
          <NavigationMenuLink
            asChild
            className={cn(
              rowLink,
              "group/item flex-row items-center gap-3 px-3 py-2",
            )}
          >
            <Link href={item.href} prefetch={false}>
              {withCovers && (
                <span className="grid aspect-video w-24 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted transition-colors group-hover/item:border-primary/30">
                  {item.image ? (
                    // biome-ignore lint/performance/noImgElement: sized by Cloudinary
                    <img
                      src={thumbUrl(item.image, 96, 54)}
                      alt=""
                      width={96}
                      height={54}
                      className="size-full object-cover"
                    />
                  ) : (
                    <ImageIcon
                      className="size-4 text-muted-foreground/50"
                      aria-hidden="true"
                    />
                  )}
                </span>
              )}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="line-clamp-2 leading-snug font-medium transition-colors group-hover/item:text-primary">
                  {item.title}
                </span>
                <span className="text-xs text-muted-foreground">
                  {item.meta}
                </span>
              </span>
            </Link>
          </NavigationMenuLink>
        </li>
      ))}
    </ul>
  );
}

/** Photo tile, or a neutral placeholder until a real photo is added. */
function AlbumTile({ album }: { album: GalleryAlbumLink }) {
  return (
    <NavigationMenuLink
      asChild
      className="group block overflow-hidden rounded-lg border p-0 in-data-[slot=navigation-menu-content]:rounded-lg hover:border-primary/30 hover:bg-transparent focus:bg-transparent"
    >
      <Link href={album.href} prefetch={false}>
        <span className="relative block aspect-4/3 bg-muted">
          {album.image ? (
            // biome-ignore lint/performance/noImgElement: already sized by Cloudinary on the server
            <img
              src={album.image}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover transition-transform group-hover:scale-105"
            />
          ) : (
            <ImageIcon
              className="absolute inset-0 m-auto size-6 text-muted-foreground/50"
              aria-hidden="true"
            />
          )}
        </span>
        <span className="block truncate px-1.5 py-1 text-[11px] font-medium">
          {album.title}
        </span>
      </Link>
    </NavigationMenuLink>
  );
}

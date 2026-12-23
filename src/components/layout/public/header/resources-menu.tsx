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

/** Built on the server (site-header.tsx) from published activities and albums. */
export type ResourcesMenuData = {
  activities: ResourceItem[];
  albums: GalleryAlbumLink[];
};

import { thumbUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";
import { Column, rowLink } from "./mega-menu";

/**
 * Resources dropdown: Blog | Activities | Gallery.
 * Same Column / row styles as the other mega menus, but three independent lists
 * instead of "pick a group on the left".
 */
export function ResourcesMenu({
  activities: items,
  albums,
}: ResourcesMenuData) {
  const { blog, activities, gallery } = resourcesMenu;
  const { latest, covers } = useLivePosts();
  const posts: ResourceItem[] = latest.map((p) => ({
    title: p.title,
    meta: `${p.category} · ${p.readMinutes} min read`,
    href: `/blog/${p.slug}`,
    image: covers[p.slug] ?? null,
  }));

  return (
    <div className="grid grid-cols-3 divide-x">
      <Column
        title={blog.title}
        action={<ViewAll href={blog.href} label="All posts" />}
      >
        {posts.length ? (
          <ItemRows items={posts} />
        ) : (
          <p className="px-5 py-4 text-sm text-muted-foreground">
            Articles are on their way.
          </p>
        )}
      </Column>

      <Column
        title={activities.title}
        action={<ViewAll href={activities.href} label="All activities" />}
      >
        {items.length ? (
          <ItemRows items={items} />
        ) : (
          <p className="px-5 py-4 text-sm text-muted-foreground">
            Write-ups are on their way.
          </p>
        )}
      </Column>

      <Column
        title={gallery.title}
        action={<ViewAll href={gallery.href} label="Open gallery" />}
      >
        {albums.length ? (
          <div className="grid grid-cols-2 gap-3 p-5">
            {albums.map((album) => (
              <AlbumTile key={album.href} album={album} />
            ))}
          </div>
        ) : (
          <p className="px-5 py-4 text-sm text-muted-foreground">
            Photos coming soon.
          </p>
        )}
      </Column>
    </div>
  );
}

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
    <ul>
      {items.map((item) => (
        <li key={item.href} className="border-b last:border-b-0">
          <NavigationMenuLink
            asChild
            className={cn(rowLink, "flex-row items-center gap-3 py-3")}
          >
            <Link href={item.href} prefetch={false}>
              {withCovers && (
                <span className="grid aspect-video w-24 shrink-0 place-items-center overflow-hidden rounded-sm border bg-muted">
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
                <span className="line-clamp-2 font-medium">{item.title}</span>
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
      className="group block overflow-hidden rounded-sm border p-0 hover:bg-transparent focus:bg-transparent"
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
        <span className="block px-2.5 py-2 text-xs font-medium">
          {album.title}
        </span>
      </Link>
    </NavigationMenuLink>
  );
}

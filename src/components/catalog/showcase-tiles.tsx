// src/components/catalog/showcase-tiles.tsx
// Picture tiles that lead into the catalogue: categories, brands, instrument types and
// industries. Server components and plain links; every picture under the fold is lazy.
import { ArrowRight, ArrowUpRight, MessageCircleQuestion } from "lucide-react";
import Link from "next/link";
import { PostCover } from "@/components/content/post-cover";
import { categoryHref } from "@/config/catalog-menu";
import { industryIcon } from "@/config/category-icons";
import {
  type IndustrySummary,
  industryHref,
} from "@/config/menus/industries-menu";
import { brandPicture, categoryPicture } from "@/config/showcase";
import { formatCount, plural } from "@/lib/catalog/format";
import type { BrandSummary, CategoryNode } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./brand-logo";
import { CategoryIcon } from "./category-icon";
import { pictureGround, ShowcasePicture } from "./showcase-picture";
import { TileList } from "./tile-list";

const card =
  "group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md";
const zoom =
  "transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:group-hover:scale-100";

export function CategoryTile({
  category,
}: {
  category: Pick<CategoryNode, "slug" | "name" | "count" | "photo">;
}) {
  const picture = categoryPicture(category.slug);
  return (
    <Link href={categoryHref(category.slug)} prefetch={false} className={card}>
      <span
        className={cn(
          "grid aspect-[16/10] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden border-b p-3 sm:p-4",
          pictureGround,
        )}
      >
        {picture || category.photo ? (
          <ShowcasePicture
            picture={picture}
            photo={category.photo}
            sizes="(min-width: 1024px) 230px, (min-width: 640px) 30vw, 45vw"
            className={zoom}
          />
        ) : (
          <CategoryIcon
            slug={category.slug}
            className="size-10 text-primary"
            strokeWidth={1.5}
          />
        )}
      </span>
      <span className="flex flex-1 items-start justify-between gap-2 p-3 sm:p-4">
        <span className="min-w-0">
          <span className="block font-heading text-sm leading-snug font-semibold text-foreground group-hover:text-primary sm:text-base">
            {category.name}
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
            {plural(category.count, "product")}
          </span>
        </span>
        <ArrowUpRight
          className="mt-0.5 hidden size-4 shrink-0 text-muted-foreground group-hover:text-primary sm:block"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}

/** A brand's tile; `count` is left out where it isn't known. */
type BrandOnTile = Omit<BrandSummary, "count"> & { count?: number };

export function BrandTile({ brand }: { brand: BrandOnTile }) {
  return (
    <Link href={`/brand/${brand.slug}`} prefetch={false} className={card}>
      <span className={cn("block aspect-[16/10] p-3 sm:p-4", pictureGround)}>
        <ShowcasePicture
          picture={brandPicture(brand.slug)}
          photo={brand.photo}
          sizes="(min-width: 1024px) 230px, (min-width: 640px) 30vw, 45vw"
          className={zoom}
        />
      </span>
      <span className="flex flex-1 items-center justify-between gap-2 border-t px-3 py-3 sm:px-4">
        {brand.logo ? (
          <>
            <BrandLogo
              name={brand.name}
              logo={brand.logo}
              sizes="112px"
              className="h-7 w-24 sm:w-28"
              imageClassName="object-left p-0"
            />
            <span className="sr-only">{brand.name}</span>
          </>
        ) : (
          <span className="truncate font-heading text-base font-bold tracking-tight text-foreground group-hover:text-primary sm:text-lg">
            {brand.name}
          </span>
        )}
        {brand.count ? (
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
            {formatCount(brand.count)}
            <span className="sr-only"> products</span>
          </span>
        ) : null}
      </span>
    </Link>
  );
}

/** Every brand as a picture, and a way to ask for one that isn't there. */
export function BrandWall({
  brands,
  ask = false,
  className,
}: {
  brands: BrandOnTile[];
  ask?: boolean;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5",
        className,
      )}
    >
      {brands.map((b) => (
        <li key={b.slug}>
          <BrandTile brand={b} />
        </li>
      ))}
      {ask ? (
        <li className="sm:col-span-2">
          <Link
            href="/request-quote"
            prefetch={false}
            className="group flex h-full flex-col justify-center rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4 transition-colors hover:border-primary sm:p-6"
          >
            <MessageCircleQuestion
              className="size-7 text-primary sm:size-8"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="mt-3 font-heading font-semibold text-foreground sm:text-lg">
              Another brand?
            </span>
            <span className="mt-1 hidden text-sm leading-relaxed text-muted-foreground sm:block">
              Send us the brand and model. We'll tell you if we can supply it,
              and suggest an equivalent if we can't.
            </span>
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
              Ask for a quote
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </Link>
        </li>
      ) : null}
    </ul>
  );
}

export type TypeTile = {
  name: string;
  href: string;
  count: number;
  photo: string | null;
};

/**
 * Instrument types with a photo each. On phones they run sideways in two rows; on wide
 * screens two rows show, with a tile that opens the rest, so the products under them stay
 * close to the top of the page.
 */
export function TypeTiles({
  types,
  topSlug,
}: {
  types: TypeTile[];
  /** Picks the icon shown for a type without a photo. */
  topSlug: string;
}) {
  return (
    <TileList
      more={types.length > 10 ? `Show all ${types.length} types` : undefined}
      className={cn(
        "-mx-[4.5%] grid auto-cols-[15.5rem] grid-flow-col gap-3 overflow-x-auto px-[4.5%] pb-1 [scrollbar-width:none]",
        "lg:mx-0 lg:auto-cols-auto lg:grid-flow-row lg:grid-cols-4 lg:grid-rows-none lg:overflow-visible lg:px-0 xl:grid-cols-5",
        types.length > 7 && "grid-rows-2",
      )}
    >
      {types.map((t) => (
        <li key={t.href}>
          <Link
            href={t.href}
            prefetch={false}
            className="group flex h-full items-center gap-3 rounded-xl border bg-card p-2 pr-3 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
          >
            <span
              className={cn(
                "grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg p-1.5",
                pictureGround,
              )}
            >
              {t.photo ? (
                <ShowcasePicture picture={null} photo={t.photo} />
              ) : (
                <CategoryIcon slug={topSlug} className="size-6 text-primary" />
              )}
            </span>
            <span className="min-w-0">
              <span className="line-clamp-2 text-sm leading-snug font-semibold text-foreground group-hover:text-primary">
                {t.name}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                {plural(t.count, "product")}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </TileList>
  );
}

/** Industries as wide pictures with the name underneath. */
export function IndustryTiles({
  industries,
}: {
  industries: IndustrySummary[];
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {industries.map((i) => {
        const Icon = industryIcon(i.icon);
        return (
          <li key={i.slug}>
            <Link href={industryHref(i.slug)} prefetch={false} className={card}>
              <PostCover src={i.coverImage} />
              <span className="flex flex-1 items-center gap-2.5 p-3 sm:p-4">
                <Icon
                  className="hidden size-5 shrink-0 text-primary sm:block"
                  aria-hidden="true"
                />
                <span className="font-heading text-sm leading-snug font-semibold text-foreground group-hover:text-primary sm:text-base">
                  {i.name}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

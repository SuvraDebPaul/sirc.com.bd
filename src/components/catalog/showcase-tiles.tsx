// src/components/catalog/showcase-tiles.tsx
// Picture tiles that lead into the catalogue: categories, brands, instrument types and
// industries. Server components and plain links; every picture under the fold is lazy.
import { ArrowRight, ArrowUpRight, MessageCircleQuestion } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PostCover } from "@/components/content/post-cover";
import { categoryHref } from "@/config/catalog-menu";
import { industryIcon } from "@/config/category-icons";
import {
  type IndustrySummary,
  industryHref,
} from "@/config/menus/industries-menu";
import { brandPicture, categoryPicture } from "@/config/showcase";
import { plural } from "@/lib/catalog/format";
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

/**
 * A picture with a name under it. The picture's box keeps its shape whatever is in it, so
 * the cards of a row are the same height: a tall photo gets smaller, not the box bigger.
 */
function PictureTile({
  href,
  picture,
  photo,
  empty,
  count,
  children,
}: {
  href: string;
  /** A ready-made one, see config/showcase. */
  picture: string | null;
  /** A product's, shown when there's no ready-made one. */
  photo: string | null;
  /** Shown when there's neither. */
  empty: ReactNode;
  /** How many products; left out where it isn't known. */
  count?: number;
  /** The name. */
  children: ReactNode;
}) {
  return (
    <Link href={href} prefetch={false} className={card}>
      <span
        className={cn(
          "grid aspect-[16/10] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden border-b p-3 sm:p-4",
          pictureGround,
        )}
      >
        {picture || photo ? (
          <ShowcasePicture
            picture={picture}
            photo={photo}
            sizes="(min-width: 1024px) 230px, (min-width: 640px) 30vw, 45vw"
            className={zoom}
          />
        ) : (
          empty
        )}
      </span>
      <span className="flex flex-1 items-start justify-between gap-2 p-3 sm:p-4">
        <span className="min-w-0">
          {children}
          {count ? (
            <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
              {plural(count, "product")}
            </span>
          ) : null}
        </span>
        <ArrowUpRight
          className="mt-0.5 hidden size-4 shrink-0 text-muted-foreground group-hover:text-primary sm:block"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}

export function CategoryTile({
  category,
}: {
  category: Pick<CategoryNode, "slug" | "name" | "count" | "photo">;
}) {
  return (
    <PictureTile
      href={categoryHref(category.slug)}
      picture={categoryPicture(category.slug)}
      photo={category.photo}
      empty={
        <CategoryIcon
          slug={category.slug}
          className="size-10 text-primary"
          strokeWidth={1.5}
        />
      }
      count={category.count}
    >
      <span className="block font-heading text-sm leading-snug font-semibold text-foreground group-hover:text-primary sm:text-base">
        {category.name}
      </span>
    </PictureTile>
  );
}

/** A brand's tile; `count` is left out where it isn't known. */
type BrandOnTile = Omit<BrandSummary, "count"> & { count?: number };

export function BrandTile({ brand }: { brand: BrandOnTile }) {
  return (
    <PictureTile
      href={`/brand/${brand.slug}`}
      picture={brandPicture(brand.slug)}
      photo={brand.photo}
      empty={
        <span
          aria-hidden="true"
          className="font-heading text-2xl font-bold tracking-tight text-primary/40"
        >
          {brand.name}
        </span>
      }
      count={brand.count}
    >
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
        <span className="block truncate font-heading text-base leading-snug font-bold tracking-tight text-foreground group-hover:text-primary sm:text-lg">
          {brand.name}
        </span>
      )}
    </PictureTile>
  );
}

/** Columns of the brand wall: on phones, on tablets and on wide screens. */
const COLUMNS = [2, 3, 5] as const;
/** The last tile takes the rest of its row, so there's no gap whatever the number of brands. */
const SPANS = [
  { 1: "col-span-1", 2: "col-span-2" },
  { 1: "sm:col-span-1", 2: "sm:col-span-2", 3: "sm:col-span-3" },
  {
    1: "lg:col-span-1",
    2: "lg:col-span-2",
    3: "lg:col-span-3",
    4: "lg:col-span-4",
    5: "lg:col-span-5",
  },
] as Record<number, string>[];
const restOfRow = (tiles: number) =>
  COLUMNS.map((columns) => columns - (tiles % columns));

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
  const rest = restOfRow(brands.length);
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
        <li className={cn(rest.map((n, i) => SPANS[i][n]))}>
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
            <span
              className={cn(
                "mt-1 hidden max-w-xl text-sm leading-relaxed text-muted-foreground",
                // A single column is too narrow for it
                rest[1] > 1 && "sm:block",
                rest[2] > 1 ? "lg:block" : "lg:hidden",
              )}
            >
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

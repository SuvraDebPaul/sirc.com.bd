// src/components/catalog/listing-extras.tsx
// What sits under a product list. All server components and plain links, so search engines
// can reach every product (the list itself shows 24 at a time and loads more on a click).
import { ArrowRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { PostCover } from "@/components/content/post-cover";
import { Container } from "@/components/layout/container";
import { categoryHref } from "@/config/catalog-menu";
import { featuresFor, resolveStory } from "@/config/menu-features";
import { brandPicture, categoryPicture } from "@/config/showcase";
import { getBrands, getCategoryTree } from "@/lib/catalog/data";
import { formatCount } from "@/lib/catalog/format";
import type { ProductCard, Ref } from "@/lib/catalog/types";
import { getLivePosts } from "@/lib/content/posts";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";
import { pictureGround, ShowcasePicture } from "./showcase-picture";
import { BrandWall, CategoryTile } from "./showcase-tiles";

/** Below this the grid already shows everything. */
const MIN_PRODUCTS = 25;

/** Every product in the list as a text link, grouped by brand or type. Closed by default. */
export function AllProducts({
  title,
  products,
  groupBy = "brand",
}: {
  title: string;
  products: ProductCard[];
  groupBy?: "brand" | "category";
}) {
  if (products.length < MIN_PRODUCTS) return null;
  const groups = new Map<string, ProductCard[]>();
  for (const p of products) {
    const key =
      groupBy === "brand" ? (p.brand?.name ?? "Other brands") : p.category.name;
    const list = groups.get(key);
    if (list) list.push(p);
    else groups.set(key, [p]);
  }
  const sorted = [...groups].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );

  return (
    <details className="group mt-12 rounded-2xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-heading font-semibold text-foreground sm:px-6 [&::-webkit-details-marker]:hidden">
        <span>
          {title}{" "}
          <span className="font-sans text-sm font-normal text-muted-foreground tabular-nums">
            ({formatCount(products.length)})
          </span>
        </span>
        <span
          className="grid size-6 shrink-0 place-items-center rounded-full border text-muted-foreground transition-transform group-open:rotate-45"
          aria-hidden="true"
        >
          +
        </span>
      </summary>
      <div className="space-y-6 border-t px-5 py-5 sm:px-6">
        {sorted.map(([name, list]) => (
          <section key={name} aria-label={name}>
            <h2 className="text-sm font-semibold text-foreground">{name}</h2>
            <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 xl:grid-cols-3">
              {list
                .toSorted((a, b) => a.name.localeCompare(b.name))
                .map((p) => (
                  <li key={p.slug} className="min-w-0">
                    <Link
                      href={`/product/${p.slug}`}
                      prefetch={false}
                      className="block truncate text-muted-foreground hover:text-primary hover:underline"
                    >
                      {p.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}

/**
 * The category's buying guide (written in the back office) and a link to the article that
 * helps choose. `guide` holds paragraphs; one starting with "## " is a heading.
 */
export async function BuyingGuide({
  topSlug,
  name,
  guide,
}: {
  topSlug: string;
  name: string;
  guide: string[];
}) {
  const story = resolveStory(featuresFor(topSlug).story, await getLivePosts());
  return (
    <section aria-labelledby="buying-guide" className="border-t bg-muted/30">
      <Container className="grid gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14 lg:py-16">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            {name}: buying guide
          </p>
          <h2
            id="buying-guide"
            className="mt-2 font-heading text-2xl font-semibold tracking-tight text-foreground"
          >
            {guide.length ? "What to check before you buy" : "Not sure which?"}
          </h2>
          {guide.length ? (
            <div className="mt-4 space-y-4 leading-relaxed text-foreground/85">
              {guide.map((p) =>
                p.startsWith("## ") ? (
                  <h3
                    key={p}
                    className="pt-2 font-heading text-lg font-semibold text-foreground"
                  >
                    {p.slice(3)}
                  </h3>
                ) : (
                  <p key={p}>{p}</p>
                ),
              )}
            </div>
          ) : (
            <p className="mt-3 leading-relaxed text-muted-foreground">
              Tell us what you need to measure, the range and the environment.
              An engineer will suggest a model and send a written quotation.{" "}
              <Link
                href="/request-quote"
                prefetch={false}
                className="font-medium text-primary hover:underline"
              >
                Request a quote
              </Link>
            </p>
          )}
        </div>
        <Link
          href={story.href}
          prefetch={false}
          className="group flex flex-col self-start overflow-hidden rounded-2xl border bg-card p-6 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
        >
          {story.image ? (
            <PostCover src={story.image} className="-mx-6 -mt-6 mb-5" />
          ) : (
            <span className="mb-4 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
              <BookOpen className="size-5" aria-hidden="true" />
            </span>
          )}
          <span className="font-heading text-lg leading-snug font-semibold text-foreground group-hover:text-primary">
            {story.title}
          </span>
          <span className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {story.description}
          </span>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
            Read the guide
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>
      </Container>
    </section>
  );
}

/** The brands in a product list as pictures, most products first. */
export async function CategoryBrands({
  name,
  products,
}: {
  name: string;
  products: ProductCard[];
}) {
  const counts = new Map<string, number>();
  for (const p of products)
    if (p.brand) counts.set(p.brand.slug, (counts.get(p.brand.slug) ?? 0) + 1);
  const brands = (await getBrands())
    .flatMap((b) => {
      const count = counts.get(b.slug);
      return count ? [{ ...b, count }] : [];
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  if (brands.length < 2) return null;
  return (
    <Container
      as="section"
      aria-labelledby="category-brands"
      className="py-10 lg:py-14"
    >
      <SectionHeading
        id="category-brands"
        eyebrow={name}
        title="Brands in this range"
        action={{ label: "All brands", href: "/products#brands" }}
      />
      <BrandWall brands={brands} className="mt-6" />
    </Container>
  );
}

/** The next categories in the catalogue's order, so a visitor can keep looking. */
export async function MoreCategories({ current }: { current: string }) {
  const tree = await getCategoryTree();
  const at = tree.findIndex((c) => c.slug === current);
  const next = [...tree.slice(at + 1), ...tree.slice(0, Math.max(at, 0))].slice(
    0,
    5,
  );
  if (!next.length) return null;
  return (
    <Container
      as="section"
      aria-labelledby="more-categories"
      className="py-12 lg:py-16"
    >
      <SectionHeading
        id="more-categories"
        eyebrow="Keep looking"
        title="More categories"
        action={{ label: "All products", href: "/products" }}
      />
      <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {next.map((c) => (
          <li key={c.slug}>
            <CategoryTile category={c} />
          </li>
        ))}
      </ul>
    </Container>
  );
}

/** Two wide pictures under a product: the rest of its brand, and of its category. */
export async function KeepLooking({
  brand: ref,
  category: { name, slug },
}: {
  brand: Ref | null;
  category: Ref;
}) {
  const [brands, tree] = await Promise.all([getBrands(), getCategoryTree()]);
  const brand = brands.find((b) => b.slug === ref?.slug);
  const category = tree.find((c) => c.slug === slug);
  const cards = [
    brand && {
      href: `/brand/${brand.slug}`,
      eyebrow: "Same brand",
      title: `More from ${brand.name}`,
      count: brand.count,
      picture: brandPicture(brand.slug),
      photo: brand.photo,
    },
    category && {
      href: categoryHref(slug),
      eyebrow: "Same category",
      title: name,
      count: category.count,
      picture: categoryPicture(slug),
      photo: category.photo,
    },
  ].filter((c) => c !== undefined);
  if (!cards.length) return null;
  return (
    <Container className="py-10 lg:py-14">
      <ul className="grid gap-4 lg:grid-cols-2">
        {cards.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              prefetch={false}
              className={cn(
                "group grid h-full grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-center gap-4 overflow-hidden rounded-2xl border p-5 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md sm:p-7",
                pictureGround,
              )}
            >
              <span>
                <span className="block text-xs font-semibold tracking-[0.14em] text-primary uppercase">
                  {c.eyebrow}
                </span>
                <span className="mt-1.5 block font-heading text-lg leading-snug font-semibold text-foreground group-hover:text-primary sm:text-2xl">
                  {c.title}
                </span>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  See {formatCount(c.count)}{" "}
                  {c.count === 1 ? "product" : "products"}
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </span>
              <ShowcasePicture
                picture={c.picture}
                photo={c.photo}
                sizes="(min-width: 1024px) 300px, 50vw"
                className="h-32 sm:h-44"
              />
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}

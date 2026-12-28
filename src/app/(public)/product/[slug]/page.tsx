// src/app/(public)/product/[slug]/page.tsx
//
// Layout (desktop):
//   ┌ breadcrumb ──────────────────────────────────────────────┐
//   │ photo        │ brand · title · stock │ buy box            │
//   │              │ At a glance bullets   │ assurances         │
//   ├ sticky tabs: Description · Accessories · In the box · Manuals · Tech specs · Reviews ┤
//   │ active panel                                              │
//   └ related instruments ─────────────────────────────────────┘

import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Gauge,
  PhoneCall,
  Truck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductActions } from "@/components/cart/product-actions";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { BuyingGuide, KeepLooking } from "@/components/catalog/listing-extras";
import { ProductGrid } from "@/components/catalog/product-card";
import { ProductGallery } from "@/components/catalog/product-gallery";
import {
  AccessoriesPanel,
  DescriptionPanel,
  InTheBoxPanel,
  ManualsPanel,
  ReviewsPanel,
  TabBarCta,
  TechSpecsPanel,
} from "@/components/catalog/product-panels";
import { ProductTabs } from "@/components/catalog/product-tabs";
import { StockBadge } from "@/components/catalog/stock-badge";
import { Container } from "@/components/layout/container";
import { JsonLd } from "@/components/seo/json-ld";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { absoluteUrl, siteConfig, whatsappLink } from "@/config/site";
import { productIntro } from "@/lib/catalog/copy";
import {
  getPrerenderProductSlugs,
  getProduct,
  getRelatedProducts,
} from "@/lib/catalog/data";
import { discountPercent, formatPrice } from "@/lib/catalog/format";
import { caps } from "@/lib/catalog/naming";
import { overviewBullets, specCount } from "@/lib/catalog/specs";
import type { ProductDetail } from "@/lib/catalog/types";
import { shareImageUrl } from "@/lib/images/cloudinary-url";
import {
  metaDescription,
  openGraph,
  pageTitle,
  SITE_TITLE,
  withClosing,
} from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";

type Props = PageProps<"/product/[slug]">;

// The whole page is in the first HTML, with a real 404 for unknown addresses. Without this,
// Next.js answers 200 with a placeholder and sends the content after it.
export const ensureStatic = "navigation";
export const instant = false;

// A handful are built ahead; every other product is rendered on its first visit, then cached
export async function generateStaticParams() {
  const slugs = await getPrerenderProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Product not found" };
  const description = productDescription(product);
  const image = product.images[0];
  return {
    title: pageTitle(productTitle(product)),
    description,
    alternates: { canonical: `/product/${slug}` },
    openGraph: openGraph({
      title: product.name,
      description,
      url: `/product/${slug}`,
      ...(image
        ? {
            images: [
              {
                url: shareImageUrl(image.url),
                width: 1200,
                height: 630,
                alt: image.alt,
              },
            ],
          }
        : {}),
    }),
  };
}

/** "Fluke 303 Clamp Meter price in Bangladesh", or just the name when that gets too long. */
function productTitle(product: ProductDetail): string {
  const brand = product.brand?.name;
  const name =
    brand && !product.name.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} ${product.name}`
      : product.name;
  return name.length <= 45 ? `${name} price in Bangladesh` : name;
}

/**
 * The meta description: the product's own summary, or else a line built from its
 * key specs, so no two products share the same text.
 */
function productDescription(product: ProductDetail): string {
  const price =
    product.priceMode === "FIXED" && product.price
      ? formatPrice(product.price)
      : "Price on request";
  if (product.summary?.trim())
    return withClosing(
      product.summary,
      `${price}, delivered across Bangladesh by ${SITE_TITLE}.`,
    );
  const specs = overviewBullets([], product.specs, 3)
    .filter((b) => b.length <= 60)
    .join("; ");
  // "Fluke 101 … by Fluke" says the brand twice
  const brand = product.brand?.name;
  const by =
    brand && !product.name.toLowerCase().startsWith(brand.toLowerCase())
      ? ` by ${brand}`
      : "";
  // Price and delivery first: the specs are what gets cut when it's long
  return metaDescription(
    `${product.name}${by}. ${price}, delivered across Bangladesh by ${SITE_TITLE}.${specs ? ` ${specs}.` : ""}`,
  );
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  // Pass only what the lookup needs: arguments become part of the cache key
  const related = await getRelatedProducts(
    {
      slug: product.slug,
      category: product.category,
      topSlug: product.topSlug,
      brand: product.brand,
    },
    4,
  );
  const [top, sub] = product.trail;
  const listHref = sub
    ? subcategoryHref(top.slug, sub.slug)
    : categoryHref(top.slug);

  return (
    <>
      <ProductJsonLd product={product} />

      {/* ------------------------------------------------ hero */}
      <Container className="py-6 lg:py-8">
        <Breadcrumbs
          items={[
            { label: "Products", href: "/products" },
            { label: top.name, href: categoryHref(top.slug) },
            ...(sub ? [{ label: sub.name, href: listHref }] : []),
            { label: product.name },
          ]}
        />

        <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(19rem,0.78fr)] xl:gap-x-10">
          {/* photo */}
          <div className="lg:row-span-2 xl:row-span-1">
            <div className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
              <ProductGallery
                images={product.images}
                name={product.name}
                categorySlug={product.topSlug}
                brand={product.brand?.name}
              />
            </div>
          </div>

          {/* title + at a glance */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {product.brand ? (
                <Link
                  href={`/brand/${product.brand.slug}`}
                  prefetch={false}
                  className="rounded-full bg-primary/10 px-3 py-1 tracking-wider text-primary uppercase transition-colors hover:bg-primary/15"
                >
                  {product.brand.name}
                </Link>
              ) : null}
              <Link
                href={listHref}
                prefetch={false}
                className="rounded-full border px-3 py-1 text-muted-foreground transition-colors hover:text-foreground"
              >
                {product.category.name}
              </Link>
            </div>

            <h1 className="mt-4 font-heading text-2xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <StockBadge
                status={product.stockStatus}
                pulse
                className="text-sm"
              />
              {product.model ? <span>Model: {product.model}</span> : null}
              {product.sku ? <span>SKU: {product.sku}</span> : null}
            </div>

            <AtAGlance product={product} />
          </div>

          {/* buy box */}
          <div className="lg:col-start-2 xl:col-start-3 xl:row-start-1">
            <div className="space-y-5 xl:sticky xl:top-[calc(var(--header-h)+1.5rem)]">
              <BuyBox product={product} />
              <Assurances />
            </div>
          </div>
        </div>
      </Container>

      {/* ------------------------------------------------ tabs */}
      <div className="mt-6 lg:mt-10">
        <ProductTabs
          aside={<TabBarCta product={product} />}
          tabs={[
            {
              id: "description",
              label: "Description",
              content: <DescriptionPanel product={product} />,
            },
            {
              id: "accessories",
              label: "Accessories",
              count: product.accessories.length,
              content: <AccessoriesPanel product={product} />,
            },
            {
              id: "in-the-box",
              label: "In the box",
              count: product.includes.length,
              content: <InTheBoxPanel product={product} />,
            },
            {
              id: "manuals",
              label: "Manuals",
              count: product.documents.length,
              content: <ManualsPanel product={product} />,
            },
            {
              id: "tech-specs",
              label: "Tech specs",
              count: specCount(product.specs),
              content: <TechSpecsPanel product={product} />,
            },
            {
              id: "reviews",
              label: "Reviews",
              content: <ReviewsPanel product={product} />,
            },
          ]}
        />
      </div>

      {/* ------------------------------------------------ related */}
      {related.length ? (
        <Container
          as="section"
          aria-labelledby="related"
          className="py-16 lg:py-24"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
                You may also need
              </p>
              <h2
                id="related"
                className="mt-1 font-heading text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                Related instruments
              </h2>
            </div>
            <Link
              href={listHref}
              prefetch={false}
              className="group hidden shrink-0 items-center gap-1.5 text-sm font-semibold text-primary sm:flex"
            >
              View all {product.category.name.toLowerCase()}
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
          <ProductGrid products={related} className="mt-6" />
        </Container>
      ) : (
        <div className="h-16 lg:h-24" />
      )}
      <BuyingGuide topSlug={product.topSlug} name={top.name} />
      <KeepLooking
        brand={product.brand}
        category={{ name: top.name, slug: top.slug }}
      />
    </>
  );
}

/* -------------------------------------------------------------------- parts */

/** One-line summary + bullet points, like a datasheet's feature list. */
function AtAGlance({ product }: { product: ProductDetail }) {
  const bullets = overviewBullets(product.features, product.specs, 6);
  const intro = product.summary?.trim() || productIntro(product);

  return (
    <section aria-labelledby="at-a-glance" className="mt-6 border-t pt-5">
      <h2 id="at-a-glance" className="sr-only">
        At a glance
      </h2>
      <p className="leading-relaxed text-pretty text-foreground/80">{intro}</p>
      {bullets.length ? (
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-snug text-foreground/90 marker:text-primary">
          {bullets.map((b) => (
            <li key={b} className="pl-1">
              {b}
            </li>
          ))}
        </ul>
      ) : null}
      <a
        href="#description"
        className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
      >
        View product details
        <ArrowRight className="size-4" aria-hidden="true" />
      </a>
    </section>
  );
}

async function BuyBox({ product }: { product: ProductDetail }) {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  const priced = product.priceMode === "FIXED" && product.price;
  const off = discountPercent(product.price, product.compareAtPrice);
  const quoteHref = `/request-quote?product=${encodeURIComponent(product.slug)}`;
  const message = `Hello SIRC, I'd like a price for: ${product.name}\n${siteConfig.url}/product/${product.slug}`;

  return (
    <div className="rounded-2xl border bg-muted/30 p-5 sm:p-6">
      {priced && product.price ? (
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Your price
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <p className="font-heading text-3xl font-semibold tracking-tight text-foreground tabular-nums sm:text-4xl">
              {formatPrice(product.price)}
            </p>
            {off && product.compareAtPrice ? (
              <>
                <s className="text-muted-foreground tabular-nums">
                  {formatPrice(product.compareAtPrice)}
                </s>
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                  Save {off}%
                </span>
              </>
            ) : null}
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Cash on delivery. Need several units? Ask for a volume quotation.
          </p>
        </div>
      ) : (
        <div>
          <p className="font-heading text-2xl font-semibold tracking-tight text-foreground">
            Price on request
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Prices depend on configuration, accessories and calibration. Tell us
            what you need and an engineer will reply with a written quotation.
          </p>
        </div>
      )}

      <ProductActions
        item={{
          slug: product.slug,
          name: product.name,
          brand: product.brand && caps(product.brand.name),
          image: product.images[0]?.url ?? product.image,
          topSlug: product.topSlug,
          price: priced ? product.price : null,
        }}
        buyable={Boolean(priced) && product.stockStatus !== "OUT_OF_STOCK"}
        outOfStock={product.stockStatus === "OUT_OF_STOCK"}
        quoteHref={quoteHref}
        whatsappHref={whatsappUrl(message)}
      />

      <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <PhoneCall className="size-4" aria-hidden="true" />
        Prefer to talk?
        <a
          href={`tel:${contact.phone}`}
          className="font-semibold text-foreground hover:text-primary"
        >
          {contact.phoneDisplay}
        </a>
      </p>
    </div>
  );
}

const assurances = [
  {
    icon: BadgeCheck,
    title: "Genuine & warranted",
    text: "Authorised channels",
  },
  { icon: Gauge, title: "Calibration support", text: "Certificate on request" },
  { icon: Truck, title: "Nationwide delivery", text: "Anywhere in Bangladesh" },
  { icon: Banknote, title: "Cash on delivery", text: "Pay when it arrives" },
];

function Assurances() {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-4 px-1">
      {assurances.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[13px] font-semibold text-foreground">
              {title}
            </span>
            <span className="block text-xs text-muted-foreground">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Structured data so search engines can show photos, price and availability. */
function ProductJsonLd({ product }: { product: ProductDetail }) {
  const url = absoluteUrl(`/product/${product.slug}`);
  return (
    <JsonLd
      data={{
        "@type": "Product",
        name: product.name,
        description: productDescription(product),
        image: product.images.map((i) => i.url),
        sku: product.sku ?? undefined,
        mpn: product.model ?? undefined,
        model: product.model ?? undefined,
        brand: product.brand
          ? { "@type": "Brand", name: product.brand.name }
          : undefined,
        category: product.trail.map((t) => t.name).join(" > "),
        url,
        // A price only when it's shown; "price on request" products have no offer
        offers:
          product.priceMode === "FIXED" && product.price
            ? {
                "@type": "Offer",
                url,
                priceCurrency: "BDT",
                price: product.price,
                itemCondition: "https://schema.org/NewCondition",
                availability:
                  product.stockStatus === "IN_STOCK"
                    ? "https://schema.org/InStock"
                    : "https://schema.org/BackOrder",
                seller: { "@id": absoluteUrl("/#organization") },
              }
            : undefined,
      }}
    />
  );
}

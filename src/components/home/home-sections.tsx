// src/components/home/home-sections.tsx
// The home page sections under the hero slider. All server components; data comes from
// the cached catalogue reads, so the page stays static.
import { ArrowUpRight, BadgeCheck, MessageCircle } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/catalog/brand-logo";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { ProductGrid } from "@/components/catalog/product-card";
import { SectionHeading } from "@/components/catalog/section-heading";
import { Container } from "@/components/layout/container";
import { categoryHref } from "@/config/catalog-menu";
import {
  serviceLinks,
  solutionHref,
  solutionIcon,
} from "@/config/menus/solutions-menu";
import { whatsappLink } from "@/config/site";
import { formatCount } from "@/lib/catalog/format";
import type {
  BrandSummary,
  CategoryNode,
  ProductCard,
} from "@/lib/catalog/types";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { getSiteSettings } from "@/lib/settings";

/* ------------------------------------------------------------ categories */

export function CategoryStrip({ tree }: { tree: CategoryNode[] }) {
  return (
    <Container
      as="section"
      aria-labelledby="home-categories"
      className="py-12 lg:py-16"
    >
      <SectionHeading
        id="home-categories"
        eyebrow="Shop by category"
        title="What do you need to measure?"
        action={{ label: "All products", href: "/products" }}
      />
      <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tree.map((c) => (
          <li key={c.slug}>
            <Link
              href={categoryHref(c.slug)}
              prefetch={false}
              className="group flex h-full items-center gap-3 rounded-xl border bg-card p-3 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md motion-reduce:hover:translate-y-0"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <CategoryIcon
                  slug={c.slug}
                  className="size-5"
                  strokeWidth={1.75}
                />
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm leading-snug font-semibold text-foreground">
                  {c.name}
                </span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {formatCount(c.count)} products
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}

/* ---------------------------------------------------------- ready to ship */

export function ReadyToShip({ products }: { products: ProductCard[] }) {
  if (!products.length) return null;
  return (
    <section aria-labelledby="home-ready" className="border-y bg-muted/30">
      <Container className="py-12 lg:py-16">
        <SectionHeading
          id="home-ready"
          eyebrow="Ready to ship"
          title="In stock with a listed price"
          text="Order today and pay cash on delivery, anywhere in Bangladesh."
          action={{ label: "See more", href: "/products#ready" }}
        />
        <ProductGrid products={products} className="mt-7" />
      </Container>
    </section>
  );
}

/* --------------------------------------------------------------- services */

const SERVICES_SHOWN = 6;
const SERVICE_ITEMS = 3;

export async function ServicesGrid() {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  const groups = (await getPublishedSolutions())
    .slice(0, SERVICES_SHOWN)
    .map((s) => ({
      slug: s.slug,
      name: s.name,
      icon: solutionIcon(s.icon),
      href: solutionHref(s.slug),
      items: serviceLinks(s),
    }));
  return (
    <Container
      as="section"
      aria-labelledby="home-services"
      className="py-12 lg:py-16"
    >
      <SectionHeading
        id="home-services"
        eyebrow="Services"
        title="Testing, calibration and inspection"
        text="Our engineers do the job on site or in our lab, with the same instruments we sell."
      />
      <div className="mt-7 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ul className="grid gap-4 sm:grid-cols-2">
          {groups.map((g) => {
            const Icon = g.icon;
            return (
              <li key={g.slug} className="flex">
                <Link
                  href={g.href}
                  prefetch={false}
                  className="group flex w-full flex-col rounded-2xl border bg-card p-5 transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
                >
                  <span className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon
                        className="size-5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="font-heading font-semibold tracking-tight text-foreground group-hover:text-primary">
                      {g.name}
                    </span>
                    <ArrowUpRight
                      className="ml-auto size-4 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </span>
                  <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                    {g.items.slice(0, SERVICE_ITEMS).map((item) => (
                      <li key={item.href} className="flex gap-2">
                        <span className="mt-2 size-1 shrink-0 rounded-full bg-primary/60" />
                        <span className="line-clamp-1">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Calibration call-out */}
        <aside className="relative isolate flex flex-col justify-between overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground">
          <div
            aria-hidden="true"
            className="absolute -top-16 -right-16 -z-10 size-56 rounded-full bg-white/10 blur-2xl"
          />
          <div>
            <BadgeCheck
              className="size-8"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <h3 className="mt-4 font-heading text-xl font-semibold tracking-tight">
              Calibration with a certificate
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-primary-foreground/85">
              Send us your multimeters, clamp meters, insulation testers,
              thermometers and gauges. We calibrate them and return each one
              with a certificate you can show your auditor.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href="/request-quote?service=calibration"
              prefetch={false}
              className="rounded-full bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-background/90"
            >
              Book calibration
            </Link>
            <a
              href={whatsappUrl(
                "Hello SIRC, I need calibration for my instruments.",
              )}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/40 px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-primary-foreground/10"
            >
              <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
            </a>
          </div>
        </aside>
      </div>
    </Container>
  );
}

/* ----------------------------------------------------------------- brands */

const BRANDS_SHOWN = 12;

export function BrandStrip({
  brands,
  stats,
}: {
  brands: BrandSummary[];
  stats: { products: number; brands: number; categories: number };
}) {
  return (
    <section aria-labelledby="home-brands" className="border-t bg-muted/30">
      <Container className="py-12 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <SectionHeading
            id="home-brands"
            eyebrow="Brands we supply"
            title="Original instruments, manufacturer warranty"
            action={{ label: "All brands", href: "/products#brands" }}
          />
          <dl className="grid grid-cols-3 divide-x rounded-2xl border bg-background shadow-sm">
            {[
              { value: stats.products, label: "Instruments" },
              { value: stats.brands, label: "Brands" },
              { value: stats.categories, label: "Categories" },
            ].map((s) => (
              <div
                key={s.label}
                className="flex flex-col-reverse px-5 py-3 text-center"
              >
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {s.label}
                </dt>
                <dd className="font-heading text-xl font-semibold text-foreground tabular-nums">
                  {formatCount(s.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {brands.slice(0, BRANDS_SHOWN).map((b) => (
            <li key={b.slug}>
              <Link
                href={`/brand/${b.slug}`}
                prefetch={false}
                className="group flex h-16 flex-col items-center justify-center rounded-xl border bg-card text-center transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md motion-reduce:hover:translate-y-0"
              >
                {b.logo ? (
                  <BrandLogo
                    name={b.name}
                    logo={b.logo}
                    sizes="120px"
                    className="h-8 w-24"
                  />
                ) : (
                  <span className="font-heading text-base font-bold tracking-tight text-foreground group-hover:text-primary">
                    {b.name}
                  </span>
                )}
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {formatCount(b.count)} products
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

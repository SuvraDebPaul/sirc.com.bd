// src/app/(public)/request-quote/page.tsx
// Quotation request: the main lead form. Links pass ?product=, ?category= or ?service=,
// which the page turns into a short "You're asking about" summary.
import { Clock, Mail, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { ListingSkeleton } from "@/components/catalog/catalog-skeleton";
import { productHref } from "@/components/catalog/product-card";
import { ProductImage } from "@/components/catalog/product-image";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Container } from "@/components/layout/container";
import { pagePicture } from "@/config/showcase";
import { whatsappLink } from "@/config/site";
import { getCategoryTree, getProduct } from "@/lib/catalog/data";
import { getPublishedServices } from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { openGraph } from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";
import { type QuoteContext, QuoteForm } from "./quote-form";

export const metadata: Metadata = {
  title: "Request a quote for test instruments",
  description:
    "Ask SIRC Engineering for a written quotation on test and measurement instruments, calibration or testing services.",
  alternates: { canonical: "/request-quote" },
  openGraph: openGraph({ url: "/request-quote" }),
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const steps = [
  {
    title: "Send your request",
    text: "Tell us the instrument or service and quantity.",
  },
  {
    title: "An engineer checks it",
    text: "We confirm the right model, accessories and calibration.",
  },
  {
    title: "Get a written quotation",
    text: "Price, delivery time and warranty, by your chosen channel.",
  },
];

export default async function RequestQuotePage({ searchParams }: Props) {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Request a quote" }]}
        eyebrow="Quotation"
        title="Request a quotation"
        description="Prices depend on configuration, accessories and calibration. Tell us what you need and an engineer will reply with a written quotation."
        image={
          <HeroPicture
            picture={pagePicture("quote")}
            alt="Process calibrator, insulation tester and clamp meter"
          />
        }
      />
      <Container className="grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:py-12">
        <Suspense fallback={<ListingSkeleton />}>
          <QuoteArea searchParams={searchParams} />
        </Suspense>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="font-heading font-semibold tracking-tight">
              How it works
            </h2>
            <ol className="mt-4 space-y-4">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{s.title}</span>
                    <span className="block text-sm text-muted-foreground">
                      {s.text}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <section className="rounded-2xl border bg-card p-5 text-sm">
            <h2 className="font-heading font-semibold tracking-tight">
              Prefer to talk?
            </h2>
            <ul className="mt-3 space-y-2.5">
              <li>
                <a
                  href={`tel:${contact.phone}`}
                  className="flex items-center gap-2.5 hover:text-primary"
                >
                  <Phone
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  {contact.phoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={whatsappUrl("Hello SIRC, I'd like a quotation.")}
                  target="_blank"
                  rel="noopener"
                  className="flex items-center gap-2.5 hover:text-primary"
                >
                  <WhatsAppIcon
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  Chat on WhatsApp
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${contact.email}`}
                  className="flex items-center gap-2.5 hover:text-primary"
                >
                  <Mail
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  {contact.email}
                </a>
              </li>
              <li className="flex items-center gap-2.5 text-muted-foreground">
                <Clock className="size-4" aria-hidden="true" />
                {contact.hours}
              </li>
            </ul>
          </section>
        </aside>
      </Container>
    </>
  );
}

const first = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 200) || undefined;

async function QuoteArea({ searchParams }: Props) {
  const params = await searchParams;
  const productSlug = first(params.product);
  const categorySlug = first(params.category);
  const serviceSlug = first(params.service);

  const [product, tree, solutions, services] = await Promise.all([
    productSlug ? getProduct(productSlug) : null,
    categorySlug ? getCategoryTree() : null,
    serviceSlug ? getPublishedSolutions() : null,
    serviceSlug ? getPublishedServices() : null,
  ]);

  // Only keep context we can actually name; unknown slugs fall back to a general request
  const category = categorySlug
    ? tree
        ?.flatMap((c) => [c, ...c.children])
        .find((c) => c.slug === categorySlug)
    : undefined;
  const serviceName = serviceSlug
    ? (services?.find((s) => s.slug === serviceSlug)?.title ??
      solutions?.find((s) => s.slug === serviceSlug)?.name)
    : undefined;

  const context: QuoteContext = product
    ? { productSlug: product.slug, productName: product.name }
    : category
      ? { categorySlug: category.slug, categoryName: category.name }
      : serviceName
        ? { service: serviceSlug, serviceName }
        : {};

  return (
    <div className="min-w-0 space-y-6">
      {product ? (
        <div className="flex items-center gap-4 rounded-2xl border bg-muted/30 p-3 pr-5">
          <div className="w-20 shrink-0 overflow-hidden rounded-xl border bg-background">
            <ProductImage
              src={product.images[0]?.url ?? product.image}
              alt={product.name}
              categorySlug={product.topSlug}
              brand={product.brand?.name}
              sizes="80px"
              className="aspect-square"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              You're asking about
            </p>
            <Link
              href={productHref(product.slug)}
              className="line-clamp-2 font-semibold hover:text-primary"
            >
              {product.name}
            </Link>
            {product.model ? (
              <p className="text-sm text-muted-foreground">
                Model {product.model}
              </p>
            ) : null}
          </div>
        </div>
      ) : category || serviceName ? (
        <div className="rounded-2xl border bg-muted/30 px-5 py-4">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            You're asking about
          </p>
          <p className="font-semibold">
            {category ? `${category.name} instruments` : serviceName}
          </p>
        </div>
      ) : null}

      <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
        <QuoteForm context={context} />
      </div>
    </div>
  );
}

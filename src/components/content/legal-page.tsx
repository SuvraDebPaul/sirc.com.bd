// src/components/content/legal-page.tsx
// The policy pages (/privacy, /terms, /returns): text edited by admins on /admin/legal.
// Static; refreshed when it's saved.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { legalLinks } from "@/config/site";
import { getLegalDoc, type LegalSlug } from "@/lib/content/legal";
import { formatPostDate } from "@/lib/dates";
import { openGraph, SITE_TITLE, withClosing } from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";
import { RichText } from "./rich-text";

export async function legalMetadata(slug: LegalSlug): Promise<Metadata> {
  const doc = await getLegalDoc(slug);
  return {
    title: doc?.title ?? "Policy",
    description: doc
      ? withClosing(
          doc.summary,
          `${SITE_TITLE}, test instruments and calibration in Bangladesh.`,
        )
      : undefined,
    alternates: { canonical: `/${slug}` },
    openGraph: openGraph({ url: `/${slug}` }),
  };
}

export async function LegalPage({ slug }: { slug: LegalSlug }) {
  const [doc, { contact, company }] = await Promise.all([
    getLegalDoc(slug),
    getSiteSettings(),
  ]);
  if (!doc) notFound();
  return (
    <>
      <CatalogHero
        crumbs={[{ label: doc.title }]}
        eyebrow="Policies"
        title={doc.title}
        description={doc.summary}
      />
      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-16 lg:py-14">
        <article className="max-w-3xl">
          <p className="mb-8 text-sm text-muted-foreground">
            Last updated{" "}
            <time dateTime={doc.updated}>{formatPostDate(doc.updated)}</time>
          </p>
          <RichText doc={doc.body} />
          <p className="mt-10 border-t pt-6 text-muted-foreground">
            Questions about this policy? Call{" "}
            <a
              href={`tel:${contact.phone}`}
              className="font-medium text-foreground hover:text-primary"
            >
              {contact.phoneDisplay}
            </a>{" "}
            or email{" "}
            <a
              href={`mailto:${contact.email}`}
              className="font-medium text-foreground hover:text-primary"
            >
              {contact.email}
            </a>
            .
          </p>
          {company.legalName || company.tradeLicence ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {[
                company.legalName,
                company.tradeLicence
                  ? `Trade licence / BIN: ${company.tradeLicence}`
                  : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
        </article>
        <nav
          aria-label="Policies"
          className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start"
        >
          <h2 className="text-sm font-semibold">Policies</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {legalLinks.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={l.href === `/${doc.slug}` ? "page" : undefined}
                  className="text-muted-foreground hover:text-primary aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </>
  );
}

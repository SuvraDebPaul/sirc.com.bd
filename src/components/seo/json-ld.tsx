// src/components/seo/json-ld.tsx
// Structured data (schema.org JSON-LD) that search engines read to show rich results:
// company details, breadcrumbs, products, articles and FAQs. Server components only.
import type { Crumb } from "@/components/catalog/breadcrumbs";
import { absoluteUrl, siteConfig } from "@/config/site";
import type { SiteSettings } from "@/lib/settings";

type Data = Record<string, unknown>;

/** Drops empty values so the output only claims what we actually know. */
function clean(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map(clean).filter((v) => v !== undefined);
    return items.length ? items : undefined;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value)
      .map(([k, v]) => [k, clean(v)] as const)
      .filter(([, v]) => v !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  return value === "" || value === null ? undefined : value;
}

export function JsonLd({ data }: { data: Data | Data[] }) {
  const payload = Array.isArray(data)
    ? data.map((d) => ({ "@context": "https://schema.org", ...d }))
    : { "@context": "https://schema.org", ...data };
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD must be inline; "<" is escaped
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(clean(payload)).replace(/</g, "\u003c"),
      }}
    />
  );
}

/** The company as search engines should know it (home page, and as publisher elsewhere). */
export function organizationLd({ contact, company, social }: SiteSettings) {
  return {
    "@type": "Organization",
    "@id": absoluteUrl("/#organization"),
    name: company.legalName || siteConfig.name,
    alternateName:
      company.legalName && company.legalName !== siteConfig.name
        ? siteConfig.name
        : undefined,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/logo.png"),
    description: siteConfig.description,
    email: contact.email,
    telephone: contact.phone,
    foundingDate: company.foundedYear,
    address: {
      "@type": "PostalAddress",
      streetAddress: contact.address,
      addressCountry: "BD",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "sales",
      telephone: contact.phone,
      email: contact.email,
      areaServed: "BD",
      availableLanguage: ["en", "bn"],
    },
    sameAs: social.map((s) => s.href),
  };
}

/** Site name and the search box Google can show under the result. */
export function websiteLd() {
  return {
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: siteConfig.name,
    url: absoluteUrl("/"),
    publisher: { "@id": absoluteUrl("/#organization") },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/search")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/** Home → … → this page, as shown in the breadcrumb bar. */
export function breadcrumbLd(items: Crumb[]) {
  const trail = [{ label: "Home", href: "/" }, ...items];
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      // The last crumb is the current page and may have no link
      item: c.href ? absoluteUrl(c.href) : undefined,
    })),
  };
}

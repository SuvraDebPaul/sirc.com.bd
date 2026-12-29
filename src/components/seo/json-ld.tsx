// src/components/seo/json-ld.tsx
// Structured data (schema.org JSON-LD) that search engines read to show rich results:
// company details, breadcrumbs, products, articles and FAQs. Server components only.
import type { Crumb } from "@/components/catalog/breadcrumbs";
import { absoluteUrl, siteConfig } from "@/config/site";
import { plainText, questionsOf, type RichDoc } from "@/lib/content/rich-text";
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
        __html: JSON.stringify(clean(payload)).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/** Points at the company's full entry on the home page, with enough to stand on its own. */
export const ORGANIZATION_REF = {
  "@type": "Organization",
  "@id": absoluteUrl("/#organization"),
  name: siteConfig.name,
  url: absoluteUrl("/"),
};

/** The return policy as Google asks for it: the page itself, so it's never out of date. */
export const returnPolicyLd = () => ({
  "@type": "MerchantReturnPolicy",
  merchantReturnLink: absoluteUrl("/returns"),
});

/** The company as search engines should know it (home page, and as publisher elsewhere). */
export function organizationLd({ contact, company, social }: SiteSettings) {
  return {
    // A local business as well, so it can show for searches near Chattogram
    "@type": ["Organization", "LocalBusiness"],
    "@id": absoluteUrl("/#organization"),
    name: company.legalName || siteConfig.name,
    alternateName:
      company.legalName && company.legalName !== siteConfig.name
        ? siteConfig.name
        : undefined,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/logo.png"),
    image: absoluteUrl("/opengraph-image.png"),
    hasMap: company.mapUrl,
    areaServed: { "@type": "Country", name: "Bangladesh" },
    paymentAccepted: "Cash on delivery, bank transfer",
    openingHoursSpecification: openingHours(contact.hours),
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
    hasMerchantReturnPolicy: returnPolicyLd(),
    knowsAbout: [
      "Test and measurement instruments",
      "Instrument calibration",
      "Electrical testing and commissioning",
      "Thermographic survey",
      "Energy audit",
      "Condition monitoring",
      "Non-destructive testing",
    ],
    sameAs: social.map((s) => s.href),
  };
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/** "Sat–Thu, 9:00–18:00" as opening hours; anything else typed in Settings is left out. */
function openingHours(text: string) {
  const m = text.match(
    /^(\w{3})\w*\s*[–-]\s*(\w{3})\w*,?\s+(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/,
  );
  const from = m ? DAYS.indexOf(m[1]) : -1;
  const to = m ? DAYS.indexOf(m[2]) : -1;
  if (!m || from < 0 || to < 0) return undefined;
  const span = ((to - from + 7) % 7) + 1;
  return {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: Array.from(
      { length: span },
      (_, i) => DAY_NAMES[(from + i) % 7],
    ),
    opens: `${m[3].padStart(2, "0")}:${m[4]}`,
    closes: `${m[5].padStart(2, "0")}:${m[6]}`,
  };
}

/** A service we carry out: solution areas and core services. */
export function ServiceJsonLd({
  name,
  description,
  path,
  image,
  offers,
}: {
  name: string;
  description: string;
  path: string;
  image?: string | null;
  /** The individual jobs inside it. */
  offers: string[];
}) {
  return (
    <JsonLd
      data={{
        "@type": "Service",
        name,
        serviceType: name,
        description,
        url: absoluteUrl(path),
        image,
        areaServed: { "@type": "Country", name: "Bangladesh" },
        provider: ORGANIZATION_REF,
        hasOfferCatalog: offers.length
          ? {
              "@type": "OfferCatalog",
              name,
              itemListElement: offers.map((o) => ({
                "@type": "Offer",
                itemOffered: { "@type": "Service", name: o },
              })),
            }
          : undefined,
      }}
    />
  );
}

/** A page that lists things (products, categories, articles, industries), in the order shown. */
export function ListJsonLd({
  type = "CollectionPage",
  name,
  description,
  path,
  items,
}: {
  type?: "CollectionPage" | "Blog" | "ImageGallery";
  name: string;
  description?: string;
  path: string;
  items: { name: string; href: string }[];
}) {
  return (
    <JsonLd
      data={{
        "@type": type,
        name,
        description,
        url: absoluteUrl(path),
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.slice(0, 24).map((item, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: item.name,
            url: absoluteUrl(item.href),
          })),
        },
      }}
    />
  );
}

/** A page about the company itself. */
export function CompanyPageJsonLd({
  type,
  name,
  path,
}: {
  type: "AboutPage" | "ContactPage";
  name: string;
  path: string;
}) {
  return (
    <JsonLd
      data={{
        "@type": type,
        name,
        url: absoluteUrl(path),
        mainEntity: ORGANIZATION_REF,
      }}
    />
  );
}

/** Products as the items of a ListJsonLd. */
export const productItems = (products: { name: string; slug: string }[]) =>
  products.map((p) => ({ name: p.name, href: `/product/${p.slug}` }));

export function FaqJsonLd({
  faqs,
}: {
  faqs: { question: string; answer: string }[];
}) {
  const complete = faqs.filter((f) => f.answer);
  if (!complete.length) return null;
  return (
    <JsonLd
      data={{
        "@type": "FAQPage",
        mainEntity: complete.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      }}
    />
  );
}

/**
 * Questions and answers written in an article: in a block for them, or under a heading such as
 * "Common questions", where each smaller heading is a question and the text below it the answer.
 */
export function FaqFromText({ doc }: { doc: RichDoc }) {
  return (
    <FaqJsonLd
      faqs={questionsOf(doc).map((f) => ({
        question: f.question,
        answer: f.answer.content.map(plainText).join(" ").trim(),
      }))}
    />
  );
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

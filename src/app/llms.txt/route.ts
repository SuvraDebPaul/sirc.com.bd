// src/app/llms.txt/route.ts
// /llms.txt: a plain-text guide to the site for AI assistants (llmstxt.org): who we are, how
// to buy, and where each kind of page is. Built from the same data as the pages, so it's
// never out of date.
import { cacheLife, cacheTag } from "next/cache";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { industryHref } from "@/config/menus/industries-menu";
import { solutionHref } from "@/config/menus/solutions-menu";
import { absoluteUrl, legalLinks, siteConfig } from "@/config/site";
import { getBrands, getCatalogStats, getCategories } from "@/lib/catalog/data";
import { formatPrice } from "@/lib/catalog/format";
import { activityHref, getPublishedActivities } from "@/lib/content/activities";
import { getPublishedIndustries } from "@/lib/content/industries";
import { getPublishedPosts } from "@/lib/content/posts";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { SITE_TITLE } from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";

/** One link of a list, with a word about what's behind it. */
const link = (name: string, path: string, about?: string | null) =>
  `- [${name}](${absoluteUrl(path)})${about ? `: ${about.replace(/\s+/g, " ").trim()}` : ""}`;

const products = (n: number) => `${n} product${n === 1 ? "" : "s"}`;

const section = (title: string, lines: string[]) =>
  lines.length ? [`## ${title}`, lines.join("\n")] : [];

async function guide(): Promise<string> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(
    "catalog",
    "categories",
    "settings",
    "posts",
    "solutions",
    "services",
    "industries",
    "activities",
  );

  const [
    { contact, company, delivery },
    stats,
    tree,
    brands,
    services,
    solutions,
    industries,
    posts,
    activities,
  ] = await Promise.all([
    getSiteSettings(),
    getCatalogStats(),
    getCategories(),
    getBrands(),
    getPublishedServices(),
    getPublishedSolutions(),
    getPublishedIndustries(),
    getPublishedPosts(),
    getPublishedActivities(),
  ]);

  return [
    `# ${SITE_TITLE}`,
    `> ${siteConfig.description} ${stats.products} instruments from ${stats.brands} brands, sold in Bangladeshi taka with delivery nationwide.`,
    [
      `- Company: ${company.legalName || siteConfig.name}`,
      `- Address: ${contact.address}`,
      `- Phone: ${contact.phoneDisplay}`,
      `- WhatsApp: https://wa.me/${contact.whatsapp}`,
      `- Email: ${contact.email}`,
      `- Hours: ${contact.hours}`,
    ].join("\n"),
    ...section("How to buy", [
      "- Products with a price can be ordered online and paid for in cash on delivery.",
      `- Products marked "Price on request" are quoted: [ask for a quotation](${absoluteUrl("/request-quote")}) and an engineer replies with a written offer.`,
      ...delivery.zones.map(
        (z) => `- Delivery to ${z.label}: ${formatPrice(z.fee)}, ${z.eta}.`,
      ),
      ...(delivery.freeFrom === null
        ? []
        : [
            `- Delivery is free on orders of ${formatPrice(delivery.freeFrom)} or more.`,
          ]),
      "- Every product page lists the brand, model number, specifications, stock and price or quotation status.",
    ]),
    ...section(
      "Instruments by category",
      tree
        .filter((c) => c.count)
        .map((c) =>
          [
            link(c.name, categoryHref(c.slug), products(c.count)),
            ...c.children
              .filter((s) => s.count)
              .map(
                (s) =>
                  `  ${link(s.name, subcategoryHref(c.slug, s.slug), products(s.count))}`,
              ),
          ].join("\n"),
        ),
    ),
    ...section(
      "Brands",
      brands.map((b) => link(b.name, `/brand/${b.slug}`, products(b.count))),
    ),
    ...section(
      "Services",
      services.map((s) => link(s.title, serviceHref(s.slug), s.summary)),
    ),
    ...section(
      "Solutions",
      solutions.map((s) => link(s.name, solutionHref(s.slug), s.summary)),
    ),
    ...section(
      "Industries",
      industries.map((i) => link(i.name, industryHref(i.slug), i.summary)),
    ),
    ...section(
      "Guides",
      posts.map((p) => link(p.title, `/blog/${p.slug}`, p.excerpt)),
    ),
    ...section(
      "Field work",
      activities.map((a) => link(a.title, activityHref(a.slug), a.summary)),
    ),
    ...section("Company and policies", [
      link("About us", "/about"),
      link("Contact", "/contact"),
      ...legalLinks.map((l) => link(l.label, l.href)),
      link("Every page", "/sitemap.xml"),
    ]),
  ].join("\n\n");
}

export async function GET() {
  return new Response(`${await guide()}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

// src/app/robots.ts
// /robots.txt. Only the production site is indexed: Vercel preview deployments and local
// builds tell crawlers to stay away, so test copies never compete with the real site.
import type { MetadataRoute } from "next";
import { isProductionSite, siteConfig } from "@/config/site";

/** Crawlers that answer questions in ChatGPT, Claude, Gemini, Perplexity, Copilot and Siri. */
const AI_ASSISTANTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Google-Extended",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot-Extended",
  "Amazonbot",
  "meta-externalagent",
  "CCBot",
];

/**
 * Tools that copy the whole website to sell figures about it. They bring no visitors, and
 * every page they read counts towards the host's free monthly allowance.
 */
const SEO_TOOLS = [
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "BLEXBot",
  "DataForSeoBot",
  "serpstatbot",
  "Barkrowler",
];

export default function robots(): MetadataRoute.Robots {
  if (!isProductionSite) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: [
      {
        // Named as well as "*", so it's plain that AI assistants may read and quote the site
        userAgent: ["*", ...AI_ASSISTANTS],
        allow: "/",
        // Private or per-visitor pages (most also carry a noindex tag)
        disallow: [
          "/admin",
          "/api",
          "/login",
          "/basket",
          "/checkout",
          "/quote",
          "/quotation",
          "/invoice",
          "/search",
          "/track",
        ],
      },
      { userAgent: SEO_TOOLS, disallow: "/" },
    ],
    sitemap: new URL("/sitemap.xml", siteConfig.url).toString(),
    host: siteConfig.url,
  };
}

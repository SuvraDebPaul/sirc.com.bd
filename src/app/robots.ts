// src/app/robots.ts
// /robots.txt. Only the production site is indexed: Vercel preview deployments and local
// builds tell crawlers to stay away, so test copies never compete with the real site.
import type { MetadataRoute } from "next";
import { isProductionSite, siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  if (!isProductionSite) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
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
    sitemap: new URL("/sitemap.xml", siteConfig.url).toString(),
    host: siteConfig.url,
  };
}

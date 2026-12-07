// src/app/robots.ts
// /robots.txt. Only the production site is indexed: Vercel preview deployments and local
// builds tell crawlers to stay away, so test copies never compete with the real site.
import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

const isProduction =
  process.env.VERCEL_ENV === "production" ||
  (!process.env.VERCEL_ENV && siteConfig.url.startsWith("https://"));

export default function robots(): MetadataRoute.Robots {
  if (!isProduction) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private or per-visitor pages (most also carry a noindex tag)
      disallow: [
        "/admin",
        "/login",
        "/basket",
        "/checkout",
        "/quote",
        "/search",
        "/track",
      ],
    },
    sitemap: new URL("/sitemap.xml", siteConfig.url).toString(),
    host: siteConfig.url,
  };
}

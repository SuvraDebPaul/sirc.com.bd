// src/app/manifest.ts
// /manifest.webmanifest: the name, colours and icon browsers use when the site is saved
// to a phone's home screen.
import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { SITE_TITLE } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_TITLE}: ${siteConfig.tagline}`,
    short_name: SITE_TITLE,
    description: siteConfig.description,
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#962926",
    icons: [
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}

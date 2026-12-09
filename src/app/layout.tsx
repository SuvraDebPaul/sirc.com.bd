import type { Metadata } from "next";
import { Geist_Mono, Inter, Roboto } from "next/font/google";
import "./globals.css";
import { isProductionSite, siteConfig } from "@/config/site";
import { openGraphBase, SITE_TITLE } from "@/lib/seo";
import { cn } from "@/lib/utils";

const interHeading = Inter({ subsets: ["latin"], variable: "--font-heading" });

const roboto = Roboto({ subsets: ["latin"], variable: "--font-sans" });

// Only for order numbers, the back office and code blocks: not preloaded on every page
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  // Pages set a plain title ("Clamp meters"); the template adds the brand
  title: { default: SITE_TITLE, template: `%s | ${SITE_TITLE}` },
  description: siteConfig.description,
  applicationName: SITE_TITLE,
  // Pages that set their own openGraph use openGraph() from lib/seo to keep these fields
  openGraph: openGraphBase,
  twitter: { card: "summary_large_image" },
  // Live site: let search engines show large photo previews and full snippets.
  // Preview / local builds: stay out of the index (robots.txt blocks crawling too).
  robots: isProductionSite
    ? {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          "max-image-preview": "large",
          "max-snippet": -1,
          "max-video-preview": -1,
        },
      }
    : { index: false, follow: false },
  // Search Console / Bing Webmaster ownership tags, set in the environment when ready
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
      : undefined,
  },
  // Phone numbers are links already; stop iOS from restyling every number (model codes)
  formatDetection: { telephone: false, address: false, email: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        geistMono.variable,
        "font-sans",
        roboto.variable,
        interHeading.variable,
      )}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

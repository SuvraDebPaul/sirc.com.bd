// src/app/global-not-found.tsx
// An address that matches no page at all. It is a page of its own, inside the website's
// header and footer, so a visitor from an old link can carry on. (As app/not-found.tsx it
// would be sent along with every other page.)
import "@/styles/website.css";
import type { Metadata } from "next";
import { Document } from "@/components/layout/document";
import { SiteFrame } from "@/components/layout/site-frame";
import { rootMetadata } from "@/lib/seo";
import NotFound from "./(public)/not-found";

export const metadata: Metadata = {
  ...rootMetadata,
  title: "Page not found | SIRC Engineering",
  robots: { index: false, follow: true },
};

export default function UnknownAddress() {
  return (
    <Document>
      <SiteFrame>
        <NotFound />
      </SiteFrame>
    </Document>
  );
}

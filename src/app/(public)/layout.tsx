// src/app/(public)/layout.tsx
// Root layout of the website.
import "@/styles/website.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Document } from "@/components/layout/document";
import { SiteFrame } from "@/components/layout/site-frame";
import { rootMetadata } from "@/lib/seo";

export const metadata: Metadata = rootMetadata;

export default function WebsiteRoot({ children }: { children: ReactNode }) {
  return (
    <Document>
      <SiteFrame>{children}</SiteFrame>
    </Document>
  );
}

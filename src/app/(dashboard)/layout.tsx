// src/app/(dashboard)/layout.tsx
// Root layout of the back office (/admin and /login). Going between the website and the back
// office loads the page afresh, which keeps their styles apart.
import "@/styles/back-office.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Document } from "@/components/layout/document";
import { rootMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...rootMetadata,
  robots: { index: false, follow: false },
};

export default function BackOfficeRoot({ children }: { children: ReactNode }) {
  return <Document>{children}</Document>;
}

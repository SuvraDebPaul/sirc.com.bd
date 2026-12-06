// src/app/(public)/terms/page.tsx
import type { Metadata } from "next";
import { LegalPage } from "@/components/content/legal-page";
import { getLegalDoc, type LegalDoc } from "@/content/legal";

const doc = getLegalDoc("terms") as LegalDoc;

export const metadata: Metadata = {
  title: doc.title,
  description: doc.summary,
  alternates: { canonical: "/terms" },
};

export default function Page() {
  return <LegalPage doc={doc} />;
}

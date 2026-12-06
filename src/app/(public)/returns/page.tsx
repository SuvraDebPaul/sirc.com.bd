// src/app/(public)/returns/page.tsx
import type { Metadata } from "next";
import { LegalPage } from "@/components/content/legal-page";
import { getLegalDoc, type LegalDoc } from "@/content/legal";

const doc = getLegalDoc("returns") as LegalDoc;

export const metadata: Metadata = {
  title: doc.title,
  description: doc.summary,
  alternates: { canonical: "/returns" },
};

export default function Page() {
  return <LegalPage doc={doc} />;
}

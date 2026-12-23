// src/app/(public)/privacy/page.tsx
// Text edited by admins on /admin/legal. Static; refreshed when it's saved.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalPage } from "@/components/content/legal-page";
import { getLegalDoc } from "@/lib/content/legal";
import { openGraph } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const doc = await getLegalDoc("privacy");
  return {
    title: doc?.title ?? "Policy",
    description: doc?.summary,
    alternates: { canonical: "/privacy" },
    openGraph: openGraph({ url: "/privacy" }),
  };
}

export default async function Page() {
  const doc = await getLegalDoc("privacy");
  if (!doc) notFound();
  return <LegalPage doc={doc} />;
}

// src/app/(public)/returns/page.tsx
// Text edited by admins on /admin/legal. Static; refreshed when it's saved.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalPage } from "@/components/content/legal-page";
import { getLegalDoc } from "@/lib/content/legal";
import { openGraph } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const doc = await getLegalDoc("returns");
  return {
    title: doc?.title ?? "Policy",
    description: doc?.summary,
    alternates: { canonical: "/returns" },
    openGraph: openGraph({ url: "/returns" }),
  };
}

export default async function Page() {
  const doc = await getLegalDoc("returns");
  if (!doc) notFound();
  return <LegalPage doc={doc} />;
}

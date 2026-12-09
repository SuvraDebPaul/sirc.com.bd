// src/app/(public)/track/page.tsx
import { PackageSearch } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { TrackForm } from "./track-form";

export const metadata: Metadata = {
  title: "Track your order",
  description:
    "Check the status of your SIRC Engineering order with your order number and mobile number.",
  alternates: { canonical: "/track" },
  // Per-customer results; robots.txt keeps crawlers out too
  robots: { index: false, follow: true },
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function TrackPage({ searchParams }: Props) {
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Track order" }]}
        badge={
          <HeroIconBadge>
            <PackageSearch />
          </HeroIconBadge>
        }
        eyebrow="Orders"
        title="Track your order"
        description="Enter the order number from your confirmation and the mobile number you ordered with."
      />
      <Container className="py-8 lg:py-12">
        <Suspense fallback={<TrackForm />}>
          <PrefilledTrackForm searchParams={searchParams} />
        </Suspense>
      </Container>
    </>
  );
}

async function PrefilledTrackForm({ searchParams }: Props) {
  const { order } = await searchParams;
  const number = (Array.isArray(order) ? order[0] : order)?.slice(0, 20);
  return <TrackForm defaultNumber={number} />;
}

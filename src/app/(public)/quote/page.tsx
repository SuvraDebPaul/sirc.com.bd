// src/app/(public)/quote/page.tsx
// The quote list: products collected while browsing, sent as one quotation request.
import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { ReadyToShip } from "@/components/home/home-sections";
import { Container } from "@/components/layout/container";
import { getReadyToShip } from "@/lib/catalog/data";
import { QuoteListView } from "./quote-list-view";

export const metadata: Metadata = {
  title: "Your quote list",
  description:
    "Collect instruments while you browse and ask SIRC Engineering for one written quotation.",
  robots: { index: false, follow: true },
};

export default async function QuoteListPage() {
  const ready = await getReadyToShip(4);
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Quote list" }]}
        badge={
          <HeroIconBadge>
            <ListChecks />
          </HeroIconBadge>
        }
        eyebrow="Quotation"
        title="Your quote list"
        description="Add instruments from any product page, set quantities, then send the list once. An engineer replies with one written quotation."
      />
      <Container className="py-8 lg:py-12">
        <QuoteListView />
      </Container>
      <ReadyToShip products={ready} />
    </>
  );
}

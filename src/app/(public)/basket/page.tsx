// src/app/(public)/basket/page.tsx
import { ShoppingCart } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { ReadyToShip } from "@/components/home/home-sections";
import { Container } from "@/components/layout/container";
import { getReadyToShip } from "@/lib/catalog/data";
import { BasketView } from "./basket-view";

export const metadata: Metadata = {
  title: "Your basket",
  robots: { index: false, follow: true },
};

export default async function BasketPage() {
  const ready = await getReadyToShip(4);
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Basket" }]}
        badge={
          <HeroIconBadge>
            <ShoppingCart />
          </HeroIconBadge>
        }
        eyebrow="Order online"
        title="Your basket"
        description="Fixed-price instruments you can order now and pay for in cash when they arrive."
      />
      <Container className="py-8 lg:py-12">
        <BasketView />
      </Container>
      <ReadyToShip products={ready} />
    </>
  );
}

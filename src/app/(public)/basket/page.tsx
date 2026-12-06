// src/app/(public)/basket/page.tsx
import { ShoppingCart } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { BasketView } from "./basket-view";

export const metadata: Metadata = {
  title: "Your basket",
  robots: { index: false, follow: true },
};

export default function BasketPage() {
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
    </>
  );
}

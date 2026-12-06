// src/app/(public)/checkout/page.tsx
import { Banknote } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { CheckoutView } from "./checkout-view";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Basket", href: "/basket" }, { label: "Checkout" }]}
        badge={
          <HeroIconBadge>
            <Banknote />
          </HeroIconBadge>
        }
        eyebrow="Cash on delivery"
        title="Checkout"
        description="Tell us where to deliver. We call to confirm every order before it ships, and you pay in cash when it arrives."
      />
      <Container className="py-8 lg:py-12">
        <CheckoutView />
      </Container>
    </>
  );
}

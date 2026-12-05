// src/app/(public)/not-found.tsx
// Shown when a page calls notFound(): unknown product, category or brand.
import { ArrowRight, SearchX } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Container className="flex flex-col items-center py-24 text-center lg:py-32">
      <span className="grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
        <SearchX className="size-8" aria-hidden="true" />
      </span>
      <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-primary uppercase">
        Error 404
      </p>
      <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-3 max-w-md text-muted-foreground">
        The product may have been renamed or retired. Browse the catalogue, or
        tell us the model you need and we&apos;ll source it.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild className="h-11 rounded-full px-6">
          <Link href="/products">
            Browse products
            <ArrowRight />
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-6">
          <Link href="/request-quote" prefetch={false}>
            Request a quote
          </Link>
        </Button>
      </div>
    </Container>
  );
}

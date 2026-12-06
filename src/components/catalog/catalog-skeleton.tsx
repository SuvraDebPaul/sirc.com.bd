// src/components/catalog/catalog-skeleton.tsx
// Shown for a split second on the first visit to a page that wasn't prerendered.
import { Container } from "@/components/layout/container";
import { ProductGridSkeleton } from "./product-card";

const bar = "animate-pulse rounded-md bg-muted";

export function ListingSkeleton() {
  return (
    <>
      <section className="border-b bg-muted/40">
        <Container className="py-7 lg:py-10">
          <div className={`${bar} h-4 w-48`} />
          <div className="mt-8 flex items-start gap-5">
            <div className="size-16 shrink-0 animate-pulse rounded-2xl bg-muted" />
            <div className="flex-1 space-y-3">
              <div className={`${bar} h-3 w-24`} />
              <div className={`${bar} h-9 w-72 max-w-full`} />
              <div className={`${bar} h-4 w-full max-w-xl`} />
            </div>
          </div>
          <div className="mt-8 flex gap-2">
            {[28, 36, 24, 32, 30].map((w) => (
              <div
                key={w}
                className="h-9 animate-pulse rounded-full bg-muted"
                style={{ width: `${w * 4}px` }}
              />
            ))}
          </div>
        </Container>
      </section>
      <Container className="py-8 lg:py-12">
        <div className="grid gap-10 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
          <div className="hidden space-y-3 lg:block">
            {Array.from({ length: 9 }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
              <div key={i} className={`${bar} h-5`} />
            ))}
          </div>
          <div className="space-y-6">
            <div className="h-10 animate-pulse rounded-full bg-muted" />
            <ProductGridSkeleton />
          </div>
        </div>
      </Container>
    </>
  );
}

export function ProductPageSkeleton() {
  return (
    <Container className="py-7 lg:py-10">
      <div className={`${bar} h-4 w-64`} />
      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-2xl bg-muted" />
        <div className="space-y-4">
          <div className={`${bar} h-4 w-24`} />
          <div className={`${bar} h-10 w-full`} />
          <div className={`${bar} h-10 w-2/3`} />
          <div className="mt-8 h-40 animate-pulse rounded-2xl bg-muted" />
          <div className="flex gap-3">
            <div className="h-12 flex-1 animate-pulse rounded-full bg-muted" />
            <div className="h-12 flex-1 animate-pulse rounded-full bg-muted" />
          </div>
        </div>
      </div>
    </Container>
  );
}

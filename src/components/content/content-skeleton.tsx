// src/components/content/content-skeleton.tsx
// Placeholder for content pages (solutions, services, industries, blog, activities)
// while their URL is resolved. Every known page is prerendered, so this only shows for
// an instant client navigation before the page arrives.
import { Container } from "@/components/layout/container";

export function ContentSkeleton() {
  return (
    <div className="animate-pulse" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="border-b bg-muted/40">
        <Container className="py-10 lg:py-14">
          <div className="h-4 w-40 rounded bg-muted" />
          <div className="mt-6 flex items-center gap-4">
            <div className="size-14 rounded-2xl bg-muted" />
            <div className="h-8 w-72 max-w-full rounded bg-muted" />
          </div>
          <div className="mt-4 h-4 w-full max-w-xl rounded bg-muted" />
        </Container>
      </div>
      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:py-14">
        <div className="space-y-3">
          {[100, 92, 96, 70, 88, 60].map((w) => (
            <div
              key={w}
              className="h-4 rounded bg-muted"
              style={{ width: `${w}%` }}
            />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-muted" />
      </Container>
    </div>
  );
}

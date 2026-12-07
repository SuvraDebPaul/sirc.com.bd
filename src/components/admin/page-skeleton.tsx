// src/components/admin/page-skeleton.tsx
// Shown inside each back-office page while it checks the session and loads its data.
// Mirrors the real layout (header, tabs, table) so nothing jumps when the page arrives.
export function AdminPageSkeleton() {
  return (
    <div className="mx-auto max-w-6xl" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="animate-pulse motion-reduce:animate-none">
        <div className="flex items-center gap-3.5">
          <div className="size-11 rounded-xl bg-muted" />
          <div className="space-y-2">
            <div className="h-3 w-20 rounded-full bg-muted" />
            <div className="h-6 w-48 rounded-lg bg-muted" />
          </div>
        </div>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <div className="h-10 w-72 rounded-xl bg-muted" />
          <div className="h-10 w-64 rounded-lg bg-muted" />
        </div>
        <div className="mt-4 overflow-hidden rounded-2xl border bg-background shadow-xs">
          <div className="h-10 border-b bg-muted/40" />
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="flex items-center gap-3 border-b px-5 py-3 last:border-0"
            >
              <div className="size-10 shrink-0 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-2/5 rounded-full bg-muted" />
                <div className="h-3 w-1/4 rounded-full bg-muted/70" />
              </div>
              <div className="h-5 w-16 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

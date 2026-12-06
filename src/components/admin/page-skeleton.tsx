// src/components/admin/page-skeleton.tsx
// Shown inside each back-office page while it checks the session and loads its data.
export function AdminPageSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="h-7 w-48 rounded bg-muted" />
      <div className="mt-2 h-4 w-72 rounded bg-muted" />
      <div className="mt-8 h-10 w-full max-w-xl rounded-lg bg-muted" />
      <div className="mt-6 space-y-2 rounded-2xl border bg-background p-4">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="h-10 rounded bg-muted/70" />
        ))}
      </div>
    </div>
  );
}

// src/components/admin/website/writer/writer-skeleton.tsx
// The writing screen while the article loads: the same bar, text column and panel.
export const WriterSkeleton = () => (
  <div className="flex min-h-dvh flex-col bg-white" aria-busy="true">
    <span className="sr-only">Loading…</span>
    <div className="admin-dark admin-frame h-16" />
    <div className="flex flex-1 animate-pulse motion-reduce:animate-none">
      <div className="min-w-0 flex-1">
        <div className="h-11 border-b bg-muted/40" />
        <div className="px-5 pt-8 sm:px-14 sm:pt-12">
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="mb-10 h-10 w-3/4 rounded-lg bg-muted" />
            <div className="h-4 rounded bg-muted" />
            <div className="h-4 rounded bg-muted" />
            <div className="h-4 w-2/3 rounded bg-muted" />
          </div>
        </div>
      </div>
      <div className="w-[22rem] shrink-0 border-l bg-[#f7f6f6] max-xl:hidden" />
    </div>
  </div>
);

// src/components/admin/layout/page-skeleton.tsx
// Shown inside each back-office page while it checks the session and loads its data.
// Mirrors the real layout so nothing jumps when the page arrives.

import { card } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

/**
 * `cards` for lists with figures above them, `record` for a single record with the dark
 * header, `form` for its create and edit pages; without any, a short list.
 */
export function AdminPageSkeleton({
  cards,
  record,
  form,
}: {
  cards?: boolean;
  record?: boolean;
  form?: boolean;
}) {
  if (form)
    return (
      <div className="mx-auto max-w-[88rem]" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <div className="animate-pulse motion-reduce:animate-none">
          <div className="h-8 w-28 rounded-full bg-muted" />
          <div className="mt-4 h-7 w-56 rounded-lg bg-muted" />
          <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="space-y-5">
              <div className={cn(card, "h-72 bg-muted/40")} />
              <div className={cn(card, "h-96 bg-muted/40")} />
            </div>
            <div className={cn(card, "h-72 bg-muted/60 max-xl:hidden")} />
          </div>
        </div>
      </div>
    );
  if (record || cards)
    return (
      <div className="mx-auto max-w-[88rem]" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <div className="animate-pulse space-y-5 motion-reduce:animate-none">
          <div className={cn(card, "h-40 bg-muted/60", record && "h-52")} />
          {record ? <div className={cn(card, "h-44 bg-muted/40")} /> : null}
          <div className={cn(card, "h-[32rem] bg-muted/40")} />
        </div>
      </div>
    );
  return (
    <div className="mx-auto max-w-[88rem]" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div
        className={cn(
          card,
          "animate-pulse space-y-6 px-5 py-5 motion-reduce:animate-none",
        )}
      >
        {[0, 1, 2].map((n) => (
          <div key={n} className="flex items-center gap-3.5">
            <div className="size-10 shrink-0 rounded-xl bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/5 rounded-full bg-muted" />
              <div className="h-3 w-3/5 rounded-full bg-muted/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

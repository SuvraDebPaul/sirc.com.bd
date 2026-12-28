// src/components/admin/page-skeleton.tsx
// Shown inside each back-office page while it checks the session and loads its data.
// Mirrors the real layout (header, tabs, table) so nothing jumps when the page arrives.
import { cn } from "@/lib/utils";
import { card } from "./styles";

/**
 * `list` for list pages: wider, and their title is in the top bar; with `cards` when figures
 * come first. `record` for a single record with the dark header, `form` for its create and
 * edit pages.
 */
export function AdminPageSkeleton({
  list,
  cards,
  record,
  form,
}: {
  list?: boolean;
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
    <div
      className={cn("mx-auto", list ? "max-w-[88rem]" : "max-w-6xl")}
      aria-busy="true"
    >
      <span className="sr-only">Loading…</span>
      <div className="animate-pulse motion-reduce:animate-none">
        <div className="flex h-10 items-center justify-between gap-3">
          <div
            className={cn(
              "rounded-lg bg-muted",
              list ? "h-4 w-72" : "h-7 w-56",
            )}
          />
          <div className="h-10 w-32 rounded-lg bg-muted max-sm:hidden" />
        </div>
        <div className={cn(card, "mt-5 overflow-hidden")}>
          <div className="flex justify-between gap-3 border-b border-border/60 p-3">
            <div className="h-9 w-72 rounded-lg bg-muted" />
            <div className="h-9 w-64 rounded-lg bg-muted max-md:hidden" />
          </div>
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="flex items-center gap-3 border-b border-border/60 px-5 py-3.5 last:border-0"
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

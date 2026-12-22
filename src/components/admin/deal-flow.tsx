// src/components/admin/deal-flow.tsx
// The deal at a glance, on every sales document: lead → quotation → customer PO → sales
// order → delivery → invoice → payment, with each step's documents and the next thing to do.
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  ClipboardList,
  FileSignature,
  HandCoins,
  Inbox,
  type LucideIcon,
  ReceiptText,
  Route,
  Truck,
} from "lucide-react";
import Link from "next/link";
import {
  type FlowAnchor,
  type FlowStepKey,
  getDealFlow,
} from "@/lib/admin/deal-flow";
import { statusTone, toneClass } from "@/lib/admin/labels";
import { cn } from "@/lib/utils";
import { btn, card, cardHeader, primary } from "./styles";

const icons: Record<FlowStepKey, LucideIcon> = {
  request: Inbox,
  quotation: FileSignature,
  po: ClipboardCheck,
  order: ClipboardList,
  delivery: Truck,
  invoice: ReceiptText,
  payment: HandCoins,
};

export async function DealFlowPanel({
  anchor,
  className,
}: {
  anchor: FlowAnchor;
  className?: string;
}) {
  const flow = await getDealFlow(anchor);
  if (!flow) return null;
  const done = flow.steps.filter((s) => s.state === "done").length;
  const counted = flow.steps.filter((s) => s.state !== "skipped").length;

  return (
    <section
      aria-label="Deal progress"
      className={cn(card, "overflow-hidden print:hidden", className)}
    >
      <div className={cn(cardHeader, "rounded-t-2xl")}>
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid size-7 shrink-0 place-items-center rounded-lg bg-background text-muted-foreground ring-1 ring-border"
          >
            <Route className="size-4" />
          </span>
          <h2 className="font-heading text-base font-semibold">
            Deal progress
          </h2>
        </div>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {done} of {counted} steps done
        </span>
      </div>

      <ol
        className={cn(
          "grid grid-cols-2 gap-px bg-border sm:grid-cols-4",
          // Seven steps leave one gap in rows of two or four: the last one fills it
          flow.steps.length % 2 && "[&>li:last-child]:col-span-2",
          flow.steps.length === 7 &&
            "xl:grid-cols-7 xl:[&>li:last-child]:col-span-1",
        )}
      >
        {flow.steps.map((step, i) => {
          const Icon = icons[step.key];
          return (
            <li
              key={step.key}
              aria-current={step.state === "active" ? "step" : undefined}
              className={cn(
                "flex min-w-0 flex-col gap-2 bg-background p-4",
                // A gradient, so the tint sits on the white instead of replacing it
                step.state === "active" &&
                  "bg-linear-to-b from-primary/[0.05] to-primary/[0.05]",
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
                    step.state === "done" && "bg-emerald-600 text-white",
                    step.state === "active" &&
                      "bg-primary text-primary-foreground ring-4 ring-primary/15",
                    step.state === "todo" && "bg-muted text-muted-foreground",
                    step.state === "skipped" &&
                      "border border-dashed text-muted-foreground",
                  )}
                >
                  {step.state === "done" ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Icon className="size-3.5" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    Step {i + 1}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-sm font-semibold",
                      step.state === "skipped" && "text-muted-foreground",
                    )}
                  >
                    {step.title}
                  </span>
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{step.summary}</p>
              {step.docs.length ? (
                <ul className="space-y-1">
                  {step.docs.map((d) => (
                    <li key={d.id}>
                      <Link
                        href={d.href}
                        aria-current={d.current ? "page" : undefined}
                        title={d.statusLabel}
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-md px-1.5 py-1 text-xs hover:bg-muted",
                          d.current && "bg-muted ring-1 ring-border",
                        )}
                      >
                        <span className="max-w-full truncate font-mono font-semibold text-primary">
                          {d.number}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded px-1.5 py-px text-[10px] font-medium ring-1 ring-inset",
                            toneClass[statusTone[d.status]],
                          )}
                        >
                          {d.statusLabel}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ol>

      {flow.actions.length ? (
        <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-4 py-3">
          <span className="mr-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Next
          </span>
          {flow.actions.map((a) => (
            <Link
              key={a.href + a.label}
              href={a.href}
              className={cn(a.primary ? primary : btn, "h-8 text-xs")}
            >
              {a.label}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ))}
        </div>
      ) : null}
    </section>
  );
}

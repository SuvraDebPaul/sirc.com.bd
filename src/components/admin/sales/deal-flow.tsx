// src/components/admin/sales/deal-flow.tsx
// The deal at a glance, on every sales document: lead → quotation → customer PO → sales
// order → delivery → invoice → payment, as one line of steps with each step's documents,
// and the next thing to do.
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { btn, card, primary } from "@/components/admin/shared/styles";
import {
  type DealFlow,
  type FlowAnchor,
  type FlowStep,
  getDealFlow,
} from "@/lib/admin/sales/deal-flow";
import { statusTone, toneClass } from "@/lib/admin/shared/labels";
import { cn } from "@/lib/utils";

export async function DealFlowPanel({
  anchor,
  className,
  skip,
}: {
  anchor: FlowAnchor;
  className?: string;
  /** Leaves out next steps whose address starts with these: the page has its own buttons. */
  skip?: string[];
}) {
  const flow = await getDealFlow(anchor);
  return flow ? (
    <DealFlowView flow={flow} className={className} skip={skip} />
  ) : null;
}

export function DealFlowView({
  flow,
  className,
  skip = [],
}: {
  flow: DealFlow;
  className?: string;
  skip?: string[];
}) {
  const actions = flow.actions.filter(
    (a) => !skip.some((s) => a.href.startsWith(s)),
  );
  // The page's own button is the main one when it does one of these
  const lead = actions.length === flow.actions.length;
  return (
    <StepsCard
      title="Deal progress"
      steps={flow.steps}
      className={className}
      actions={
        actions.length ? (
          <div className="flex flex-wrap items-center gap-2">
            {actions.map((a) => (
              <Link
                key={a.href + a.label}
                href={a.href}
                className={cn(lead && a.primary ? primary : btn, "h-9 px-3.5")}
              >
                {a.label}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            ))}
          </div>
        ) : null
      }
    />
  );
}

type CardStep = Omit<FlowStep, "key"> & { key: string };

/** A card with numbered steps on one line. */
export function StepsCard({
  title,
  steps,
  actions,
  className,
}: {
  title: string;
  steps: CardStep[];
  actions?: ReactNode;
  className?: string;
}) {
  const done = steps.filter((s) => s.state === "done").length;
  const counted = steps.filter((s) => s.state !== "skipped").length;
  return (
    <section
      aria-label={title}
      className={cn(card, "@container print:hidden", className)}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 pt-4 pb-4">
        <div>
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {done} of {counted} steps done
          </p>
        </div>
        {actions}
      </header>
      <ol
        style={{ "--steps": steps.length } as CSSProperties}
        className="px-5 pb-5 @[50rem]:grid @[50rem]:grid-cols-[repeat(var(--steps),minmax(0,1fr))]"
      >
        {steps.map((step, i) => (
          <Step key={step.key} step={step} n={i + 1} />
        ))}
      </ol>
    </section>
  );
}

/** Side by side where there's room, under each other where there isn't. */
function Step({ step, n }: { step: CardStep; n: number }) {
  const { state } = step;
  return (
    <li
      aria-current={state === "active" ? "step" : undefined}
      className="group/step relative flex min-w-0 gap-3.5 pb-5 last:pb-0 @[50rem]:block @[50rem]:pr-2 @[50rem]:pb-0"
    >
      {/* The line on to the next step */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-9 bottom-1 left-3.5 w-0.5 -translate-x-1/2 rounded-full group-last/step:hidden @[50rem]:top-3.5 @[50rem]:right-2 @[50rem]:bottom-auto @[50rem]:left-9 @[50rem]:h-0.5 @[50rem]:w-auto @[50rem]:translate-x-0 @[50rem]:-translate-y-1/2",
          state === "done" ? "bg-emerald-600/70" : "bg-border",
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
          state === "done" && "bg-emerald-600 text-white",
          state === "active" &&
            "bg-primary text-primary-foreground ring-4 ring-primary/15",
          state === "todo" && "bg-[#f1eded] text-muted-foreground",
          state === "skipped" &&
            "border border-dashed border-foreground/25 text-muted-foreground",
        )}
      >
        {state === "done" ? <Check className="size-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1 @max-[50rem]:pt-1 @[50rem]:mt-3">
        <p
          className={cn(
            "text-sm font-semibold",
            state === "active" && "text-primary",
            (state === "todo" || state === "skipped") &&
              "text-muted-foreground",
          )}
        >
          {step.title}
          {state === "done" ? <span className="sr-only"> (done)</span> : null}
        </p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {step.summary}
        </p>
        {step.docs.length ? (
          <ul className="mt-2 space-y-1.5">
            {step.docs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-1.5">
                {d.current ? (
                  <span
                    aria-current="page"
                    className="max-w-full truncate text-[13px] font-semibold tabular-nums"
                  >
                    {d.number}
                  </span>
                ) : (
                  <Link
                    href={d.href}
                    className="max-w-full truncate rounded text-[13px] font-semibold text-primary tabular-nums underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {d.number}
                  </Link>
                )}
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] leading-4 font-medium",
                    toneClass[statusTone[d.status]],
                  )}
                >
                  {d.statusLabel}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}

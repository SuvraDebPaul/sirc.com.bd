// src/components/content/faqs.tsx
import type { ReactNode } from "react";

/** FAQ with native <details>: no JavaScript needed. */
export function Faqs({
  faqs,
}: {
  faqs: { question: string; answer: ReactNode }[];
}) {
  return (
    <div className="divide-y rounded-2xl border bg-card">
      {faqs.map((f) => (
        <details key={f.question} className="group px-5 py-4 sm:px-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground [&::-webkit-details-marker]:hidden">
            {f.question}
            <span
              className="grid size-6 shrink-0 place-items-center rounded-full border text-muted-foreground transition-transform group-open:rotate-45"
              aria-hidden="true"
            >
              +
            </span>
          </summary>
          <div className="mt-3 leading-relaxed text-muted-foreground">
            {f.answer}
          </div>
        </details>
      ))}
    </div>
  );
}

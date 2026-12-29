// src/components/admin/shared/forms/form-section.tsx
// One titled card of a form.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { card, cardHeader } from "../styles";

export function FormSection({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    // Not overflow-hidden: the pick lists hang over the edge of the card
    <section className={card}>
      <div className={cn(cardHeader, "flex-wrap")}>
        <div className="min-w-0">
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          {description ? (
            <p className="text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

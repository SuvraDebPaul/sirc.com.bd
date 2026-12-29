// src/components/admin/overview/attention.tsx
// What needs somebody today, and what came in last.
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { adminSection } from "@/config/admin-nav";
import {
  byUrgency,
  type Todo,
  type TodoGroupKey,
  type TodoTone,
} from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { Card } from "./parts";

const sectionOf: Record<TodoGroupKey, string> = {
  CUSTOMER: "/admin/customers",
  ORDER: "/admin/orders",
  LEAD: "/admin/leads",
  QUOTATION: "/admin/quotations",
  INVOICE: "/admin/invoices",
  BILL: "/admin/purchases",
  STOCK: "/admin/stock",
  REPAIR: "/admin/repairs",
};

const toneText: Record<TodoTone, string> = {
  red: "text-destructive",
  amber: "text-amber-700",
  gray: "text-muted-foreground",
};

export function Attention({ todo, show = 6 }: { todo: Todo; show?: number }) {
  const items = todo.groups.flatMap((g) => g.items).sort(byUrgency);
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          Needs attention
          {items.length ? (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary/10 px-1.5 font-sans text-xs font-semibold text-primary tabular-nums">
              {items.length}
            </span>
          ) : null}
        </span>
      }
      action={{ href: "/admin/todo", label: "To do" }}
      className="h-full"
    >
      {items.length ? (
        <ul className="flex-1 px-2 pb-2">
          {items.slice(0, show).map((i) => {
            const Icon = adminSection(sectionOf[i.kind])?.icon;
            return (
              <li key={`${i.kind}${i.id}`}>
                <Link
                  href={i.href}
                  className="flex items-start gap-3 rounded-xl px-3 py-2.5 outline-none transition-colors hover:bg-[#f7f5f5] focus-visible:bg-[#f1eded]"
                >
                  {Icon ? (
                    <Icon
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        toneText[i.reason.tone],
                      )}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {i.title}
                    </span>
                    <span
                      className={cn(
                        "block truncate text-[13px]",
                        toneText[i.reason.tone],
                      )}
                    >
                      {i.reason.text}
                    </span>
                  </span>
                  {i.amount ? (
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {i.amount}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="grid flex-1 place-content-center justify-items-center gap-2 border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          <CheckCircle2
            className="size-6 text-emerald-600"
            aria-hidden="true"
          />
          All caught up.
        </div>
      )}
      {items.length > show ? (
        <Link
          href="/admin/todo"
          className="border-t border-border/60 px-5 py-2.5 text-center text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-primary focus-visible:text-primary"
        >
          {items.length - show} more
        </Link>
      ) : null}
    </Card>
  );
}

export function Latest({
  title,
  href,
  empty,
  rows,
}: {
  title: string;
  href: string;
  empty: string;
  rows: {
    href: string;
    name: string;
    code: string;
    when: string;
    amount?: string;
    badge: ReactNode;
  }[];
}) {
  return (
    <Card title={title} action={{ href, label: "View all" }}>
      {rows.length ? (
        <ul className="px-2 pb-2">
          {rows.map((r) => (
            <li key={r.href}>
              <Link
                href={r.href}
                className="flex items-center gap-4 rounded-xl px-3 py-2.5 outline-none transition-colors hover:bg-[#f7f5f5] focus-visible:bg-[#f1eded]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {r.name}
                  </span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {r.code} · {r.when}
                  </span>
                </span>
                {r.amount ? (
                  <span className="text-sm font-medium tabular-nums">
                    {r.amount}
                  </span>
                ) : null}
                {r.badge}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      )}
    </Card>
  );
}

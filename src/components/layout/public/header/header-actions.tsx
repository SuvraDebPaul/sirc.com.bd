// src/components/layout/public/header/header-actions.tsx
import type { LucideIcon } from "lucide-react";
import { FileText, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { ListCount } from "@/components/cart/list-count";
import { Button } from "@/components/ui/button";
import type { ListKind } from "@/lib/cart/store";

type ActionProps = {
  kind: ListKind;
  label: string;
  icon: LucideIcon;
};

function ActionLink({ kind, label, icon: Icon }: ActionProps) {
  return (
    <Link
      href={`/${kind}`}
      prefetch={false}
      className="relative flex flex-col items-center gap-0.5 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Icon className="size-5 text-foreground" aria-hidden="true" />
      {/* Icon-only below 1280px so the row fits at 1024px */}
      <span className="sr-only xl:not-sr-only">{label}</span>
      <ListCount kind={kind} className="absolute top-0 right-0.5" />
    </Link>
  );
}

export function HeaderActions() {
  return (
    <div className="hidden items-center gap-1 lg:flex">
      <ActionLink kind="quote" label="Quote" icon={FileText} />
      <ActionLink kind="basket" label="Basket" icon={ShoppingCart} />
      <Button asChild size="sm" className="ml-2 h-10 rounded-full px-5">
        <Link href="/request-quote" prefetch={false}>
          <FileText aria-hidden="true" />
          Request a quote
        </Link>
      </Button>
    </div>
  );
}

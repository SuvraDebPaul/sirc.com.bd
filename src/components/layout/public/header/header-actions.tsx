// src/components/layout/public/header/header-actions.tsx
import type { LucideIcon } from "lucide-react";
import { FileText, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type ActionProps = {
  href: string;
  label: string;
  count: number;
  icon: LucideIcon;
};

function ActionLink({ href, label, count, icon: Icon }: ActionProps) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={count > 0 ? `${label}, ${count} items` : label}
      className="relative flex flex-col items-center gap-0.5 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Icon className="size-5 text-foreground" aria-hidden="true" />
      {/* Icon-only below 1280px so the row fits at 1024px */}
      <span className="hidden xl:inline">{label}</span>
      {count > 0 && (
        <span className="absolute top-0 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
          {count}
        </span>
      )}
    </Link>
  );
}

export function HeaderActions({
  quoteCount = 0,
  basketCount = 0,
}: {
  quoteCount?: number;
  basketCount?: number;
}) {
  return (
    <div className="hidden items-center gap-1 lg:flex">
      <ActionLink
        href="/quote"
        label="Quote"
        count={quoteCount}
        icon={FileText}
      />
      <ActionLink
        href="/basket"
        label="Basket"
        count={basketCount}
        icon={ShoppingCart}
      />
      <Button asChild size="sm" className="ml-2 h-10 rounded-full px-5">
        <Link href="/request-quote" prefetch={false}>
          <FileText aria-hidden="true" />
          Request a quote
        </Link>
      </Button>
    </div>
  );
}

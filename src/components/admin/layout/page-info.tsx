// src/components/admin/layout/page-info.tsx
// The left of the top bar: the page you're on, and today's date in Bangladesh.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { adminSection } from "@/config/admin-nav";
import { cn } from "@/lib/utils";

const date = (weekday: "long" | "short", month: "long" | "short") =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    weekday,
    day: "numeric",
    month,
    year: "numeric",
  });
const long = date("long", "long");
const short = date("short", "short");

/** A tab left open overnight still moves on to the new day. */
function onNewDay(update: () => void) {
  const timer = setInterval(update, 60_000);
  document.addEventListener("visibilitychange", update);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", update);
  };
}
/** `now` is the time on the server, so the date is there before the scripts load. */
const useToday = (format: Intl.DateTimeFormat, now: number) =>
  useSyncExternalStore(
    onNewDay,
    () => format.format(new Date()),
    () => format.format(now),
  );

/** Pages under a section that have a name of their own. */
const subPages: Record<string, string> = {
  "/admin/money/moves": "Transfers",
  "/admin/money/start": "Opening balances",
  "/admin/posts/topics": "Categories and tags",
  "/admin/reports/sales": "Sales",
  "/admin/reports/profit": "Profit",
  "/admin/reports/receivables": "Customers owe you",
  "/admin/reports/payables": "You owe suppliers",
  "/admin/reports/balance": "Balance sheet",
};

export const PageInfo = ({ now }: { now: number }) => (
  <PageInfoView path={usePathname()} now={now} />
);

export function PageInfoView({ path, now }: { path: string; now: number }) {
  const section = adminSection(path);
  const [, , page, below] = path.split("/");
  const named = subPages[path.split("/").slice(0, 4).join("/")];
  const sub = below ? (named ?? (below === "new" ? "New" : "Details")) : null;
  const label = section?.label ?? "Back office";
  return (
    <div className="min-w-0 leading-tight">
      <p className="flex min-w-0 items-baseline gap-1.5 font-heading text-[15px] font-semibold">
        {sub && section ? (
          <>
            <Link
              href={`/admin/${page}`}
              className={cn(
                "truncate rounded underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
                // Where it's tight, the page's own name says enough
                named && "max-xl:hidden",
              )}
            >
              {label}
            </Link>
            <span
              aria-hidden="true"
              className={cn(
                "font-normal text-muted-foreground/60",
                named && "max-xl:hidden",
              )}
            >
              /
            </span>
            <span
              className={cn(
                "truncate font-medium text-muted-foreground",
                named && "max-xl:font-semibold max-xl:text-foreground",
              )}
            >
              {sub}
            </span>
          </>
        ) : (
          <span className="truncate">{label}</span>
        )}
      </p>
      <p className="mt-0.5 min-h-4 truncate text-xs text-muted-foreground">
        <Today now={now} />
      </p>
    </div>
  );
}

function Today({ now }: { now: number }) {
  const full = useToday(long, now);
  const brief = useToday(short, now);
  return (
    <>
      <span className="max-xl:hidden">{full}</span>
      <span className="xl:hidden">{brief}</span>
    </>
  );
}

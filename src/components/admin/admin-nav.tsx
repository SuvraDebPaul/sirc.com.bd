// src/components/admin/admin-nav.tsx
// Back-office navigation: a fixed sidebar on desktop, a slide-in sheet on mobile.
// Pages are grouped by job (sales, catalogue, services, content, administration); each
// group can be folded away, and the choice is remembered in this browser.
"use client";

import { ArrowUpRight, ChevronDown, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useId, useSyncExternalStore } from "react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  adminNavGroups as groups,
  type NavCounts,
  type NavGroup,
  type NavItem,
} from "@/config/admin-nav";
import { cn } from "@/lib/utils";

const NO_COUNTS: NavCounts = {
  billsDue: 0,
  pendingOrders: 0,
  newLeads: 0,
  acceptedQuotes: 0,
  followUps: 0,
  overdueInvoices: 0,
  inTransit: 0,
};

/* ------------------------------------------------ folded groups (localStorage) */

const STORAGE_KEY = "sirc-admin-nav-folded";
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

const readFolded = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
};

function toggleFolded(id: string) {
  const folded = new Set(readFolded().split(",").filter(Boolean));
  if (folded.has(id)) folded.delete(id);
  else folded.add(id);
  try {
    localStorage.setItem(STORAGE_KEY, [...folded].join(","));
  } catch {
    // private mode: folding just won't be remembered
  }
  for (const l of listeners) l();
}

/** Every group starts open on the server and on first paint, then follows the saved choice. */
function useFolded() {
  const raw = useSyncExternalStore(subscribe, readFolded, () => "");
  return new Set(raw.split(",").filter(Boolean));
}

/* ------------------------------------------------ pieces */

const isActive = (item: NavItem, pathname: string | null) =>
  pathname !== null &&
  (item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`));

const badgeText = (n: number) => (n > 99 ? "99+" : String(n));

function NavLink({
  item,
  active,
  count,
}: {
  item: NavItem;
  active: boolean;
  count: number;
}) {
  const { icon: Icon } = item;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group/item relative flex h-8 items-center gap-2.5 rounded-lg pr-2 pl-1 text-sm font-medium text-muted-foreground outline-none transition-colors",
        "hover:bg-foreground/[0.04] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
        active &&
          "bg-primary/[0.07] font-semibold text-primary hover:bg-primary/[0.09] hover:text-primary",
      )}
    >
      {/* accent bar on the sidebar's edge */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-1/2 -left-3 h-4 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-opacity",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-md border border-transparent transition-colors",
          "group-hover/item:border-border group-hover/item:bg-background group-hover/item:shadow-xs",
          active &&
            "bg-primary text-primary-foreground shadow-sm shadow-primary/25 group-hover/item:border-transparent group-hover/item:bg-primary",
        )}
      >
        <Icon className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.badge && count > 0 ? (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
          {badgeText(count)}
          <span className="sr-only"> {item.badge.hint}</span>
        </span>
      ) : null}
    </Link>
  );
}

function Group({
  group,
  pathname,
  counts,
  folded,
  wrap,
}: {
  group: NavGroup;
  pathname: string | null;
  counts: NavCounts;
  folded: boolean;
  wrap: (link: ReactNode) => ReactNode;
}) {
  const listId = useId();
  // A folded group still shows the page you're on, so you never lose your place
  const visible = folded
    ? group.items.filter((i) => isActive(i, pathname))
    : group.items;
  const waiting = group.items.reduce(
    (n, i) => n + (i.badge ? counts[i.badge.count] : 0),
    0,
  );

  return (
    <li>
      {group.label && group.id ? (
        <button
          type="button"
          onClick={() => toggleFolded(group.id as string)}
          aria-expanded={!folded}
          aria-controls={listId}
          className="group/head mb-0.5 flex h-6 w-full items-center gap-2 rounded-md px-2 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground/75 uppercase outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <span className="flex-1 text-left">{group.label}</span>
          {folded && waiting > 0 ? (
            <span className="grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold tracking-normal text-primary-foreground tabular-nums">
              {badgeText(waiting)}
              <span className="sr-only"> waiting</span>
            </span>
          ) : null}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-3.5 opacity-0 transition-[transform,opacity] group-hover/head:opacity-100 group-focus-visible/head:opacity-100",
              folded && "-rotate-90 opacity-100",
            )}
          />
        </button>
      ) : null}
      <ul id={listId} className="space-y-0.5">
        {visible.map((item) => (
          <li key={item.href}>
            {wrap(
              <NavLink
                item={item}
                active={isActive(item, pathname)}
                count={item.badge ? counts[item.badge.count] : 0}
              />,
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

function NavLinks({
  pathname,
  admin,
  counts = NO_COUNTS,
  wrap = (l) => l,
}: {
  /** Null while the URL isn't known yet (prerendered shell): nothing highlighted. */
  pathname: string | null;
  admin?: boolean;
  counts?: NavCounts;
  wrap?: (link: ReactNode) => ReactNode;
}) {
  const folded = useFolded();
  return (
    <ul className="space-y-4">
      {groups
        .filter((g) => admin || !g.adminOnly)
        .map((group) => (
          <Group
            key={group.id ?? "top"}
            group={group}
            pathname={pathname}
            counts={counts}
            folded={Boolean(group.id && folded.has(group.id))}
            wrap={wrap}
          />
        ))}
    </ul>
  );
}

/** Opens the public site in a new tab: compact icon button for the sidebar header. */
export function ViewStoreButton() {
  return (
    <a
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      title="View store (opens in a new tab)"
      className="grid size-8 shrink-0 place-items-center rounded-lg border text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/[0.05] hover:text-primary"
    >
      <ArrowUpRight aria-hidden="true" className="size-4" />
      <span className="sr-only">View store (opens in a new tab)</span>
    </a>
  );
}

/** Opens the public site in a new tab. */
export function ViewStoreLink() {
  return (
    <a
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      className="group/store flex items-center gap-2.5 rounded-lg border border-dashed px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-solid hover:border-primary/30 hover:bg-primary/[0.04] hover:text-primary"
    >
      <span className="flex-1">View store</span>
      <ArrowUpRight
        aria-hidden="true"
        className="size-4 transition-transform group-hover/store:translate-x-0.5 group-hover/store:-translate-y-0.5"
      />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** Wrap in <Suspense fallback={<AdminSidebarNavShell />}>: the highlight needs the URL. */
export function AdminSidebarNav({
  admin,
  counts,
}: {
  admin: boolean;
  counts: NavCounts;
}) {
  return (
    <nav aria-label="Back office">
      <NavLinks pathname={usePathname()} admin={admin} counts={counts} />
    </nav>
  );
}

export function AdminSidebarNavShell() {
  return (
    <nav aria-label="Back office">
      <NavLinks pathname={null} />
    </nav>
  );
}

export function AdminMobileNav({
  footer,
  admin,
  counts,
}: {
  footer: ReactNode;
  admin: boolean;
  counts: NavCounts;
}) {
  const pathname = usePathname();
  const waiting = counts.pendingOrders + counts.newLeads;
  return (
    <Sheet>
      <SheetTrigger
        aria-label={waiting ? `Open menu (${waiting} waiting)` : "Open menu"}
        className="relative grid size-10 place-items-center rounded-lg hover:bg-muted"
      >
        <Menu className="size-5" />
        {waiting > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background"
          />
        ) : null}
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 p-0">
        <SheetHeader className="border-b">
          <SheetTitle>Back office</SheetTitle>
        </SheetHeader>
        <nav aria-label="Back office" className="flex-1 overflow-y-auto p-3">
          <NavLinks
            pathname={pathname}
            admin={admin}
            counts={counts}
            wrap={(l) => <SheetClose asChild>{l}</SheetClose>}
          />
        </nav>
        <div className="space-y-3 border-t p-3">
          <SheetClose asChild>
            <ViewStoreLink />
          </SheetClose>
          {footer}
        </div>
      </SheetContent>
    </Sheet>
  );
}

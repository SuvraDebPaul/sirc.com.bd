// src/components/admin/layout/admin-nav.tsx
// Back-office navigation: a fixed sidebar on desktop, a slide-in sheet on mobile.
// Pages are grouped by job (sales, purchases, catalogue…). A group opens to show its pages
// on a guide line, and stays open or closed the way it was left (open-groups.ts).
"use client";

import {
  ArrowUpRight,
  ChevronRight,
  Globe,
  type LucideIcon,
  Menu,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef } from "react";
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
  NAV_OPEN_FIRST,
  type NavCounts,
  type NavGroup,
  type NavItem,
} from "@/config/admin-nav";
import { cn } from "@/lib/utils";
import { useOpenGroups } from "./open-groups";

const NO_COUNTS: NavCounts = {
  billsDue: 0,
  pendingOrders: 0,
  newLeads: 0,
  acceptedQuotes: 0,
  followUps: 0,
  overdueInvoices: 0,
  inTransit: 0,
  repairsToCheck: 0,
  backupLate: 0,
};

const isActive = (item: NavItem, pathname: string | null) =>
  pathname !== null &&
  (item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`));

/** A page at the top, or the head of a group. */
const row =
  "group/row flex h-9 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-foreground/85 outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:h-11";
const here =
  "bg-foreground/[0.13] text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.25)] hover:bg-foreground/[0.15]";

const RowIcon = ({ icon: Icon, lit }: { icon: LucideIcon; lit: boolean }) => (
  <Icon
    aria-hidden="true"
    className={cn(
      "size-4.5 shrink-0 transition-colors",
      lit
        ? "text-[#ff9384]"
        : "text-muted-foreground group-hover/row:text-foreground",
    )}
  />
);

const Count = ({ n, hint }: { n: number; hint: string }) => (
  <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-foreground/[0.12] px-1.5 text-[11px] font-semibold text-foreground tabular-nums">
    {n > 99 ? "99+" : n}
    <span className="sr-only"> {hint}</span>
  </span>
);

type Shared = {
  pathname: string | null;
  counts: NavCounts;
  wrap: (link: ReactNode) => ReactNode;
};

function PageRow({ item, pathname, wrap }: Shared & { item: NavItem }) {
  const active = isActive(item, pathname);
  return wrap(
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(row, active && here)}
    >
      <RowIcon icon={item.icon} lit={active} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
    </Link>,
  );
}

/** A page inside a group: its name lines up with the group's, right of the guide line. */
function SubPage({ item, pathname, counts, wrap }: Shared & { item: NavItem }) {
  const active = isActive(item, pathname);
  const n = item.badge ? counts[item.badge.count] : 0;
  return wrap(
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-8 items-center gap-2 rounded-lg pr-2.5 pl-3 text-sm text-foreground/70 outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:h-10",
        active && [
          here,
          "font-medium",
          // Lights up its piece of the guide line
          "before:absolute before:-left-[10.5px] before:h-4 before:w-[3px] before:rounded-full before:bg-[#ff9384]",
        ],
      )}
    >
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.badge && n > 0 ? <Count n={n} hint={item.badge.hint} /> : null}
    </Link>,
  );
}

function Group({
  group,
  icon,
  open,
  onToggle,
  ...shared
}: Shared & {
  group: NavGroup;
  icon: LucideIcon;
  open: boolean;
  onToggle: () => void;
}) {
  const listId = useId();
  const current = group.items.some((i) => isActive(i, shared.pathname));
  const waiting = group.items.reduce(
    (n, i) => n + (i.badge ? shared.counts[i.badge.count] : 0),
    0,
  );
  return (
    <li className="scroll-my-6">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={listId}
        // Closed, the group itself shows that you're somewhere inside it
        className={cn(row, current && (open ? "text-foreground" : here))}
      >
        <RowIcon icon={icon} lit={current} />
        <span className="min-w-0 flex-1 truncate">{group.label}</span>
        {!open && waiting > 0 ? <Count n={waiting} hint="waiting" /> : null}
        <ChevronRight
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-[rotate,color] duration-200 group-hover/row:text-foreground motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
      </button>
      <div
        id={listId}
        // Opened near the bottom, the pages would be out of sight
        onTransitionEnd={(e) => {
          if (open && e.target === e.currentTarget)
            e.currentTarget.parentElement?.scrollIntoView({ block: "nearest" });
        }}
        className={cn(
          "grid transition-[grid-template-rows,visibility] duration-200 ease-out motion-reduce:duration-[1ms]",
          open ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="relative pt-1 pb-1.5 pl-7.5 before:absolute before:top-1.5 before:bottom-2 before:left-[20.5px] before:w-px before:bg-foreground/15">
            {group.items.map((item) => (
              <li key={item.href}>
                <SubPage item={item} {...shared} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}

/** The groups under their headings, in the order of config/admin-nav. */
const areas = [...new Set(groups.map((g) => g.area))].map((area) => ({
  area,
  groups: groups.filter((g) => g.area === area),
}));

function NavLinks({
  admin,
  saved = NAV_OPEN_FIRST,
  pathname,
  counts = NO_COUNTS,
  wrap = (l) => l,
}: Partial<Shared> & {
  /** Null while the URL isn't known yet (prerendered shell): nothing highlighted. */
  pathname: string | null;
  admin?: boolean;
  /** The open groups, from the cookie. */
  saved?: string;
}) {
  const nav = useRef<HTMLDivElement>(null);
  const current =
    groups.find((g) => g.id && g.items.some((i) => isActive(i, pathname)))
      ?.id ?? null;
  const { open, toggle } = useOpenGroups(current, saved);
  const shared = { pathname, counts, wrap };

  // Arriving from the search or a link: the page may be further down the menu
  // biome-ignore lint/correctness/useExhaustiveDependencies: once for every page
  useEffect(() => {
    nav.current
      ?.querySelector("[aria-current=page]")
      ?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  return (
    <div ref={nav} className="space-y-3">
      {areas.map(({ area, groups }) => {
        const mine = groups.filter((g) => admin || !g.adminOnly);
        if (!mine.length) return null;
        return (
          <div key={area ?? "top"}>
            {area ? (
              <p className="mb-1 px-3 text-xs font-medium text-muted-foreground/80">
                {area}
              </p>
            ) : null}
            <ul className="space-y-0.5">
              {mine.map((group) =>
                group.id && group.icon ? (
                  <Group
                    key={group.id}
                    group={group}
                    icon={group.icon}
                    open={open.has(group.id)}
                    onToggle={() => toggle(group.id as string)}
                    {...shared}
                  />
                ) : (
                  group.items.map((item) => (
                    <li key={item.href}>
                      <PageRow item={item} {...shared} />
                    </li>
                  ))
                ),
              )}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** Opens the public site in a new tab. */
export function ViewStoreLink() {
  return (
    <a
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      className="group/store flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Globe className="size-4.5 shrink-0" aria-hidden="true" />
      <span className="flex-1">View website</span>
      <ArrowUpRight
        aria-hidden="true"
        className="size-4 opacity-60 transition-transform group-hover/store:translate-x-0.5 group-hover/store:-translate-y-0.5"
      />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

type MenuProps = {
  admin: boolean;
  counts: NavCounts;
  /** The open groups, from the cookie; undefined on a first visit. */
  saved: string | undefined;
};

/** Wrap in <Suspense fallback={<AdminSidebarNavShell />}>: the highlight needs the URL. */
export function AdminSidebarNav(props: MenuProps) {
  return (
    <nav aria-label="Back office">
      <NavLinks pathname={usePathname()} {...props} />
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

export function AdminMobileNav(props: MenuProps) {
  const { counts } = props;
  const pathname = usePathname();
  const waiting = counts.pendingOrders + counts.newLeads;
  return (
    <Sheet>
      <SheetTrigger
        aria-label={waiting ? `Open menu (${waiting} waiting)` : "Open menu"}
        className="relative -ml-2 grid size-10 shrink-0 place-items-center rounded-xl outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <Menu className="size-5" />
        {waiting > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background"
          />
        ) : null}
      </SheetTrigger>
      <SheetContent
        side="left"
        className="admin-dark admin-frame w-72 gap-0 border-0 p-0"
      >
        <SheetHeader className="border-b">
          <SheetTitle>Back office</SheetTitle>
        </SheetHeader>
        <nav
          aria-label="Back office"
          className="admin-frame-scroll relative flex-1 overflow-y-auto p-3"
        >
          <NavLinks
            pathname={pathname}
            {...props}
            wrap={(l) => <SheetClose asChild>{l}</SheetClose>}
          />
        </nav>
        <div className="border-t p-3">
          <SheetClose asChild>
            <ViewStoreLink />
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}

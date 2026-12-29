// src/components/admin/layout/topbar.tsx
// The menus on the right of the back-office top bar: start something new, what's waiting,
// the public site, and your account.
"use client";

import {
  Bell,
  ChevronDown,
  ExternalLink,
  LogOut,
  Plus,
  Settings,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { DropdownMenu as Menu } from "radix-ui";
import { type ComponentProps, startTransition } from "react";
import { StaffAvatar } from "@/components/admin/settings/profile-forms";
import {
  adminNavGroups,
  adminSection,
  type NavCounts,
  newDocuments,
} from "@/config/admin-nav";
import { logout } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

const panel =
  "z-50 max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto rounded-xl border bg-background p-1.5 text-sm shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1";
const entry =
  "flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 outline-none select-none data-highlighted:bg-muted";
const iconButton =
  "relative grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-open:bg-muted data-open:text-foreground";

const Panel = ({
  className,
  ...props
}: ComponentProps<typeof Menu.Content>) => (
  <Menu.Portal>
    <Menu.Content
      align="end"
      sideOffset={8}
      collisionPadding={12}
      className={cn(panel, className)}
      {...props}
    />
  </Menu.Portal>
);

export function CreateMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger className="hidden h-10 items-center gap-2 rounded-xl bg-primary pr-3 pl-3.5 text-sm font-medium text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_1px_3px_rgb(0_0_0/0.3)] outline-none transition-[filter] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex">
        <Plus className="size-4" aria-hidden="true" />
        New
        <ChevronDown className="size-3.5 opacity-70" aria-hidden="true" />
      </Menu.Trigger>
      <Panel className="w-60">
        {newDocuments.map((d) => {
          const Icon = adminSection(d.section)?.icon;
          return (
            <Menu.Item key={d.href} asChild>
              <Link href={d.href} className={entry}>
                {Icon ? (
                  <Icon
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : null}
                {d.label}
              </Link>
            </Menu.Item>
          );
        })}
      </Panel>
    </Menu.Root>
  );
}

/** Everything with a badge in the menu, in one place. */
export function AlertsMenu({ counts }: { counts: NavCounts }) {
  const waiting = adminNavGroups
    .flatMap((g) => g.items)
    .flatMap((i) => {
      const n = i.badge ? counts[i.badge.count] : 0;
      return n && i.badge ? [{ ...i, n, hint: i.badge.hint }] : [];
    });
  const total = waiting.reduce((n, w) => n + w.n, 0);
  return (
    <Menu.Root>
      <Menu.Trigger
        className={iconButton}
        aria-label={total ? `Waiting for you: ${total}` : "Nothing waiting"}
      >
        <Bell className="size-5" aria-hidden="true" />
        {total ? (
          <span
            aria-hidden="true"
            className="absolute top-1 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground tabular-nums ring-2 ring-background"
          >
            {total > 99 ? "99+" : total}
          </span>
        ) : null}
      </Menu.Trigger>
      <Panel className="w-80">
        <Menu.Label className="px-2.5 pt-1.5 pb-2 font-heading font-semibold">
          Waiting for you
        </Menu.Label>
        {waiting.map((w) => (
          <Menu.Item key={w.href} asChild>
            <Link href={w.href} className={entry}>
              <w.icon
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{w.label}</span>
                <span className="block text-xs text-muted-foreground">
                  {w.n} {w.hint}
                </span>
              </span>
              <span className="font-semibold tabular-nums">{w.n}</span>
            </Link>
          </Menu.Item>
        ))}
        {total ? null : (
          <p className="px-2.5 pt-1 pb-4 text-muted-foreground">
            All caught up.
          </p>
        )}
        <Menu.Separator className="-mx-1.5 my-1.5 h-px bg-border" />
        <Menu.Item asChild>
          <Link
            href="/admin/todo"
            className={cn(entry, "justify-center font-medium text-primary")}
          >
            Open the to-do list
          </Link>
        </Menu.Item>
      </Panel>
    </Menu.Root>
  );
}

export type TopbarStaff = {
  name: string;
  email: string | null;
  role: "ADMIN" | "STAFF";
  avatarUrl: string | null;
  designation: string | null;
};

export function AccountMenu({ staff }: { staff: TopbarStaff }) {
  const role = staff.role === "ADMIN" ? "Administrator" : "Staff";
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Your account: ${staff.name}`}
        className="group flex shrink-0 items-center gap-2.5 rounded-xl p-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-open:bg-muted xl:pr-2"
      >
        <StaffAvatar
          name={staff.name}
          url={staff.avatarUrl}
          size={34}
          className="bg-foreground/15 text-foreground"
        />
        <span className="hidden max-w-40 leading-tight xl:block">
          <span className="block truncate text-sm font-semibold">
            {staff.name}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {staff.designation || role}
          </span>
        </span>
        <ChevronDown
          className="hidden size-4 text-muted-foreground transition-transform group-data-open:rotate-180 xl:block"
          aria-hidden="true"
        />
      </Menu.Trigger>
      <Panel className="w-72">
        <div className="flex items-center gap-3 px-2.5 pt-2 pb-3">
          <StaffAvatar name={staff.name} url={staff.avatarUrl} size={44} />
          <div className="min-w-0">
            <p className="truncate font-heading font-semibold">{staff.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {staff.email || staff.designation || ""}
            </p>
            <p className="mt-1 text-xs font-medium text-primary">{role}</p>
          </div>
        </div>
        <Menu.Separator className="-mx-1.5 mb-1.5 h-px bg-border" />
        <Menu.Item asChild>
          <Link href="/admin/account" className={entry}>
            <UserRound
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            Your account
          </Link>
        </Menu.Item>
        {staff.role === "ADMIN" ? (
          <Menu.Item asChild>
            <Link href="/admin/settings" className={entry}>
              <Settings
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              Settings
            </Link>
          </Menu.Item>
        ) : null}
        <Menu.Item asChild>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className={entry}
          >
            <ExternalLink
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            View the website
          </a>
        </Menu.Item>
        <Menu.Separator className="-mx-1.5 my-1.5 h-px bg-border" />
        <Menu.Item
          onSelect={() => startTransition(() => logout())}
          className={cn(entry, "text-destructive")}
        >
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </Menu.Item>
      </Panel>
    </Menu.Root>
  );
}

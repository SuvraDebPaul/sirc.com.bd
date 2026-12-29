// src/app/(dashboard)/admin/layout.tsx
// Back-office frame: the menu on the left, and a top bar with search, new documents, what's
// waiting and the account. The frame is static; the session is read inside Suspense
// boundaries (here for the menus, and in each page for its content).

import type { Metadata } from "next";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import {
  AdminMobileNav,
  AdminSidebarNav,
  AdminSidebarNavShell,
} from "@/components/admin/layout/admin-nav";
import { AdminFrame } from "@/components/admin/layout/frame";
import { PageInfo } from "@/components/admin/layout/page-info";
import { QuickFind } from "@/components/admin/layout/quick-find";
import {
  AccountMenu,
  AlertsMenu,
  CreateMenu,
} from "@/components/admin/layout/topbar";
import { NAV_COOKIE } from "@/config/admin-nav";
import { getNavCounts } from "@/lib/admin/overview/overview";
import { getStaffBadge } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Back office", template: "%s | SIRC back office" },
  robots: { index: false, follow: false },
};

/** The nav lists admin-only pages for admins (display only; each page checks the role). */
async function menu() {
  const [staff, counts, jar] = await Promise.all([
    getStaffBadge(),
    getNavCounts(),
    cookies(),
  ]);
  const saved = jar.get(NAV_COOKIE)?.value;
  return { admin: staff?.role === "ADMIN", counts, saved };
}

const SidebarNav = async () => <AdminSidebarNav {...(await menu())} />;
const MobileNav = async () => <AdminMobileNav {...(await menu())} />;

async function Page() {
  await io();
  return <PageInfo now={Date.now()} />;
}

async function Search() {
  return <QuickFind admin={(await getStaffBadge())?.role === "ADMIN"} />;
}

async function Menus() {
  const [staff, counts] = await Promise.all([getStaffBadge(), getNavCounts()]);
  if (!staff) redirect("/login");
  return (
    <>
      <CreateMenu />
      <AlertsMenu counts={counts} />
      <span
        aria-hidden="true"
        className="mx-1.5 h-7 w-px bg-border max-lg:hidden"
      />
      <AccountMenu
        // Only what the menu shows goes to the browser
        staff={{
          name: staff.name,
          email: staff.email,
          role: staff.role,
          avatarUrl: staff.avatarUrl,
          designation: staff.designation,
        }}
      />
    </>
  );
}

const Bone = ({ className }: { className: string }) => (
  <span
    className={`block animate-pulse rounded-lg bg-muted motion-reduce:animate-none ${className}`}
  />
);

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminFrame
      nav={
        <Suspense fallback={<AdminSidebarNavShell />}>
          <SidebarNav />
        </Suspense>
      }
      mobileNav={
        <Suspense fallback={<span className="size-8 lg:hidden" />}>
          <MobileNav />
        </Suspense>
      }
      page={
        <Suspense fallback={<Bone className="h-9 w-32" />}>
          <Page />
        </Suspense>
      }
      search={
        <Suspense fallback={<Bone className="size-10 md:w-52 xl:w-80" />}>
          <Search />
        </Suspense>
      }
      menus={
        <Suspense fallback={<Bone className="h-10 w-24 lg:w-64 xl:w-80" />}>
          <Menus />
        </Suspense>
      }
    >
      {children}
    </AdminFrame>
  );
}

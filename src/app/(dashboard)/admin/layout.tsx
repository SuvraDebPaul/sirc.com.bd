// src/app/(dashboard)/admin/layout.tsx
// Back-office shell. The frame is static; the session is read inside Suspense boundaries
// (staff menu and nav highlight here, page content inside each page).
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import {
  AdminMobileNav,
  AdminSidebarNav,
  AdminSidebarNavShell,
  ViewStoreButton,
} from "@/components/admin/admin-nav";
import { StaffMenu, StaffMenuSkeleton } from "@/components/admin/staff-menu";
import { getNavCounts } from "@/lib/admin/queries";
import { getStaffBadge } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Back office", template: "%s | SIRC back office" },
  robots: { index: false, follow: false },
};

function Brand() {
  return (
    <Link
      href="/admin"
      className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
    >
      <Image
        src="/logo.png"
        alt=""
        width={64}
        height={48}
        className="h-8 w-auto"
        loading="eager"
      />
      <span className="leading-tight">
        <span className="block font-heading text-sm font-bold whitespace-nowrap">
          SIRC Engineering
        </span>
        <span className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-emerald-500"
          />
          Back office
        </span>
      </span>
    </Link>
  );
}

/** The nav lists admin-only pages for admins (display only; each page checks the role). */
async function SidebarNav() {
  const [staff, counts] = await Promise.all([getStaffBadge(), getNavCounts()]);
  return <AdminSidebarNav admin={staff?.role === "ADMIN"} counts={counts} />;
}

async function MobileNav({ footer }: { footer: ReactNode }) {
  const [staff, counts] = await Promise.all([getStaffBadge(), getNavCounts()]);
  return (
    <AdminMobileNav
      footer={footer}
      admin={staff?.role === "ADMIN"}
      counts={counts}
    />
  );
}

const staffMenu = (
  <Suspense fallback={<StaffMenuSkeleton />}>
    <StaffMenu />
  </Suspense>
);

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-muted/30">
      <aside className="sticky top-0 hidden print:hidden! h-dvh w-64 shrink-0 flex-col border-r bg-background lg:flex">
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 pr-3 pl-5">
          <Brand />
          <ViewStoreButton />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pt-2 pb-4 [scrollbar-width:thin]">
          <Suspense fallback={<AdminSidebarNavShell />}>
            <SidebarNav />
          </Suspense>
        </div>
        <div className="shrink-0 p-3">
          <div className="rounded-xl border bg-muted/40 p-2">{staffMenu}</div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex print:hidden h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur lg:hidden">
          <Suspense fallback={<span className="size-10" />}>
            <MobileNav footer={staffMenu} />
          </Suspense>
          <Brand />
        </header>
        <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

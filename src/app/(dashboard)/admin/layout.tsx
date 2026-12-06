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
} from "@/components/admin/admin-nav";
import { StaffMenu, StaffMenuSkeleton } from "@/components/admin/staff-menu";
import { getStaffBadge } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Back office", template: "%s | SIRC back office" },
  robots: { index: false, follow: false },
};

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5">
      <Image
        src="/logo.png"
        alt=""
        width={64}
        height={48}
        className="h-8 w-auto"
        loading="eager"
      />
      <span className="leading-tight">
        <span className="block font-heading text-sm font-bold tracking-wide uppercase">
          SIRC
        </span>
        <span className="block text-xs text-muted-foreground">Back office</span>
      </span>
    </Link>
  );
}

/** The nav lists admin-only pages for admins (display only; each page checks the role). */
async function SidebarNav() {
  const staff = await getStaffBadge();
  return <AdminSidebarNav admin={staff?.role === "ADMIN"} />;
}

async function MobileNav({ footer }: { footer: ReactNode }) {
  const staff = await getStaffBadge();
  return <AdminMobileNav footer={footer} admin={staff?.role === "ADMIN"} />;
}

const staffMenu = (
  <Suspense fallback={<StaffMenuSkeleton />}>
    <StaffMenu />
  </Suspense>
);

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-muted/30">
      <aside className="sticky top-0 hidden print:hidden! h-dvh w-60 shrink-0 flex-col border-r bg-background lg:flex">
        <div className="flex h-16 items-center border-b px-5">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <Suspense fallback={<AdminSidebarNavShell />}>
            <SidebarNav />
          </Suspense>
        </div>
        <div className="border-t p-3">{staffMenu}</div>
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

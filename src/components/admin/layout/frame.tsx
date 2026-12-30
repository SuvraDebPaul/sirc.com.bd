// src/components/admin/layout/frame.tsx
// The back-office frame: the sidebar and top bar are one dark piece, and the page is a light
// panel set into it. Only the arrangement; the layout fills the slots.
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ViewStoreLink } from "./admin-nav";

function Brand() {
  return (
    <Link
      href="/admin"
      className="flex shrink-0 items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* The logo is made for white */}
      <span className="grid h-10 place-items-center rounded-xl bg-white px-1.5 shadow-sm">
        <Image
          src="/logo.png"
          alt=""
          width={64}
          height={48}
          className="h-7 w-auto"
          loading="eager"
        />
      </span>
      <span className="leading-tight">
        <span className="block font-heading text-sm font-semibold whitespace-nowrap">
          SIRC Engineering
        </span>
        <span className="block text-xs text-muted-foreground">Back office</span>
      </span>
    </Link>
  );
}

/** Rounds the panel's top corner; it hangs from the top bar, so it stays while scrolling. */
const Corner = ({ right }: { right?: boolean }) => (
  <span
    aria-hidden="true"
    className={
      right
        ? "admin-dark admin-frame pointer-events-none absolute top-full right-0 size-5 mask-[radial-gradient(circle_at_0_100%,transparent_19.5px,black_20px)] lg:hidden"
        : "admin-dark admin-frame pointer-events-none absolute top-full left-0 size-5 mask-[radial-gradient(circle_at_100%_100%,transparent_19.5px,black_20px)] lg:size-7 lg:mask-[radial-gradient(circle_at_100%_100%,transparent_27.5px,black_28px)]"
    }
  />
);

export function AdminFrame({
  nav,
  mobileNav,
  page,
  search,
  menus,
  children,
}: {
  nav: ReactNode;
  mobileNav: ReactNode;
  page: ReactNode;
  search: ReactNode;
  menus: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-1 bg-[#f7f6f6] print:bg-white">
      <aside className="admin-dark admin-frame sticky top-0 hidden h-dvh w-64 shrink-0 flex-col lg:flex print:hidden!">
        <div className="flex h-18 shrink-0 items-center px-5">
          <Brand />
        </div>
        {/* `relative` keeps the menu's hidden labels inside; else they make the page longer */}
        <div className="admin-frame-scroll relative min-h-0 flex-1 overflow-y-auto motion-safe:scroll-smooth mask-[linear-gradient(transparent,black_0.5rem,black_calc(100%-0.75rem),transparent)] pt-2 pr-1.5 pb-3 pl-3 [scrollbar-gutter:stable]">
          {nav}
        </div>
        <div className="border-t p-3">
          <ViewStoreLink />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="admin-dark admin-frame sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 px-4 sm:px-6 lg:h-18 lg:px-8 print:hidden">
          {mobileNav}
          <div className="min-w-0 flex-1">{page}</div>
          <div className="shrink-0 md:mr-1.5">{search}</div>
          <div className="flex shrink-0 items-center gap-1 md:gap-2">
            {menus}
          </div>
          <Corner />
          <Corner right />
        </header>
        <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

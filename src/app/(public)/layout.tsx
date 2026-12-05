import type { ReactNode } from "react";
import { MobileTabBar } from "@/components/layout/public/header/mobile-tab-bar";
import { SiteHeader } from "@/components/layout/public/header/site-header";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 pb-20 lg:pb-0">
        {children}
      </main>
      <footer>Footer</footer>
      <MobileTabBar />
    </>
  );
}

import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/public/footer/site-footer";
import { MobileTabBar } from "@/components/layout/public/header/mobile-tab-bar";
import { SiteHeader } from "@/components/layout/public/header/site-header";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      {/* The footer adds its own bottom padding for the mobile tab bar */}
      <SiteFooter />
      <MobileTabBar />
    </>
  );
}

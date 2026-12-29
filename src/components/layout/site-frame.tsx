// src/components/layout/site-frame.tsx
// Header, footer and the phone's tab bar around every page of the website.
import type { ReactNode } from "react";
import { CategoryIconsProvider } from "@/components/catalog/category-icon";
import { SiteFooter } from "@/components/layout/footer/site-footer";
import { MobileTabBar } from "@/components/layout/header/mobile-tab-bar";
import { SiteHeader } from "@/components/layout/header/site-header";
import { SiteSettingsProvider } from "@/components/providers/site-settings";
import { getFrame } from "@/lib/frame";
import { getSiteSettings } from "@/lib/settings";

export async function SiteFrame({ children }: { children: ReactNode }) {
  const [{ categories }, { contact, delivery }] = await Promise.all([
    getFrame(),
    getSiteSettings(),
  ]);
  const icons = Object.fromEntries(categories.map((c) => [c.slug, c.icon]));
  return (
    <SiteSettingsProvider settings={{ contact, delivery }}>
      <CategoryIconsProvider icons={icons}>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        {/* The footer adds its own bottom padding for the mobile tab bar */}
        <SiteFooter />
        <MobileTabBar />
      </CategoryIconsProvider>
    </SiteSettingsProvider>
  );
}

import type { ReactNode } from "react";
import { CategoryIconsProvider } from "@/components/catalog/category-icon";
import { SiteFooter } from "@/components/layout/public/footer/site-footer";
import { MobileTabBar } from "@/components/layout/public/header/mobile-tab-bar";
import { SiteHeader } from "@/components/layout/public/header/site-header";
import { SiteSettingsProvider } from "@/components/site-settings";
import { getCategoryIconNames } from "@/lib/catalog/menu";
import { getSiteSettings } from "@/lib/settings";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Both cached: icons with the catalogue, settings until they're saved again
  const [icons, settings] = await Promise.all([
    getCategoryIconNames(),
    getSiteSettings(),
  ]);
  return (
    <SiteSettingsProvider settings={settings}>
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

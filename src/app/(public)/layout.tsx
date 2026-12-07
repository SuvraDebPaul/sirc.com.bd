import type { ReactNode } from "react";
import { CategoryIconsProvider } from "@/components/catalog/category-icon";
import { LivePostsProvider } from "@/components/content/live-posts";
import { SiteFooter } from "@/components/layout/public/footer/site-footer";
import { MobileTabBar } from "@/components/layout/public/header/mobile-tab-bar";
import { SiteHeader } from "@/components/layout/public/header/site-header";
import { SiteSettingsProvider } from "@/components/site-settings";
import { getCategoryIconNames } from "@/lib/catalog/menu";
import { getLivePosts } from "@/lib/content/posts";
import { getSiteSettings } from "@/lib/settings";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Both cached: icons with the catalogue, settings until they're saved again
  const [icons, settings, livePosts] = await Promise.all([
    getCategoryIconNames(),
    getSiteSettings(),
    getLivePosts(),
  ]);
  return (
    <SiteSettingsProvider settings={settings}>
      <CategoryIconsProvider icons={icons}>
        <LivePostsProvider posts={livePosts}>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          {/* The footer adds its own bottom padding for the mobile tab bar */}
          <SiteFooter />
          <MobileTabBar />
        </LivePostsProvider>
      </CategoryIconsProvider>
    </SiteSettingsProvider>
  );
}

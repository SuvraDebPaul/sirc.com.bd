// src/components/layout/public/header/site-header.tsx
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { whatsappLink } from "@/config/site";
import { getCatalogMenu } from "@/lib/catalog/menu";
import { getSiteSettings } from "@/lib/settings";
import { Container } from "../../container";
import { DesktopNav } from "./desktop-nav";
import { HeaderActions } from "./header-actions";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { TopBar } from "./top-bar";

export async function SiteHeader() {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  // Cached; refreshed whenever categories or products change in the back office
  const catalog = await getCatalogMenu();
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-3 focus:ring-ring/50"
      >
        Skip to content
      </a>

      {/* `sticky` also makes the header the anchor for the dropdown panels, so they span the full screen width */}
      <Container
        as="header"
        variant="full"
        className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80"
      >
        {/* Row 1: search + contact */}
        <TopBar />

        {/* Row 2: logo · menu · actions. No `relative` here, so dropdowns anchor to the header above */}
        <Container className="flex h-14 items-center gap-3 lg:h-16 lg:gap-4 xl:gap-6">
          <MobileMenu catalog={catalog} />
          <Logo />
          <DesktopNav catalog={catalog} />
          <div className="ml-auto flex items-center">
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Chat on WhatsApp"
            >
              <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="size-5 text-[#25D366]" />
              </a>
            </Button>
            <HeaderActions />
          </div>
        </Container>
      </Container>
    </>
  );
}

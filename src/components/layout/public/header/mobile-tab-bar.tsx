// src/components/layout/store/header/mobile-tab-bar.tsx
import type { LucideIcon } from "lucide-react";
import { FileText, House, LayoutGrid, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { ListCount } from "@/components/cart/list-count";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { whatsappLink } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";

const tabs: {
  label: string;
  href: string;
  icon: LucideIcon;
  count?: "quote" | "basket";
}[] = [
  { label: "Home", href: "/", icon: House },
  { label: "Products", href: "/products", icon: LayoutGrid },
  { label: "Quote", href: "/quote", icon: FileText, count: "quote" },
  { label: "Basket", href: "/basket", icon: ShoppingCart, count: "basket" },
];

const tabClass =
  "flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground";

export async function MobileTabBar() {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  return (
    <nav
      aria-label="Quick links"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {tabs.map(({ label, href, icon: Icon, count }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              className={`${tabClass} relative`}
            >
              <Icon className="size-5 text-foreground" aria-hidden="true" />
              {count ? (
                <ListCount
                  kind={count}
                  className="absolute top-1 left-1/2 ml-1"
                />
              ) : null}
              {label}
            </Link>
          </li>
        ))}
        <li>
          <a
            href={whatsappUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className={tabClass}
          >
            <WhatsAppIcon className="size-5 text-[#25D366]" />
            WhatsApp
          </a>
        </li>
      </ul>
    </nav>
  );
}

// src/components/layout/public/header/mobile-tab-bar.tsx
import type { LucideIcon } from "lucide-react";
import { ClipboardList, House, LayoutGrid, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ListCount } from "@/components/cart/list-count";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { whatsappLink } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";
import { ActiveMark } from "./active-mark";

const tabs: {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Pages that belong to it, by the first part of their address. */
  sections: string[];
  count?: "quote" | "basket";
}[] = [
  { label: "Home", href: "/", icon: House, sections: [""] },
  {
    label: "Products",
    href: "/products",
    icon: LayoutGrid,
    sections: ["products", "category", "brand", "product", "search"],
  },
  {
    label: "Quote",
    href: "/quote",
    icon: ClipboardList,
    sections: ["quote", "request-quote"],
    count: "quote",
  },
  {
    label: "Basket",
    href: "/basket",
    icon: ShoppingCart,
    sections: ["basket", "checkout"],
    count: "basket",
  },
];

const tabClass =
  "relative flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground transition-colors active:bg-primary/8 has-data-current:font-semibold has-data-current:text-primary";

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
        {tabs.map(({ label, href, icon: Icon, sections, count }) => (
          <li key={href}>
            <Link href={href} prefetch={false} className={tabClass}>
              <Icon className="size-5" aria-hidden="true" />
              {count ? (
                <ListCount
                  kind={count}
                  className="absolute top-1 left-1/2 ml-1"
                />
              ) : null}
              {label}
              <Suspense fallback={null}>
                <ActiveMark
                  sections={sections}
                  className="absolute inset-x-4 -top-px h-0.5 rounded-full bg-primary"
                />
              </Suspense>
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

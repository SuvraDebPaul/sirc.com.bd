// src/components/layout/store/header/mobile-tab-bar.tsx
import type { LucideIcon } from "lucide-react";
import { FileText, House, LayoutGrid, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { whatsappUrl } from "@/config/site";

const tabs: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Home", href: "/", icon: House },
  { label: "Categories", href: "/categories", icon: LayoutGrid },
  { label: "Quote", href: "/quote", icon: FileText },
  { label: "Basket", href: "/basket", icon: ShoppingCart },
];

const tabClass =
  "flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground";

export function MobileTabBar() {
  return (
    <nav
      aria-label="Quick links"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {tabs.map(({ label, href, icon: Icon }) => (
          <li key={href}>
            <Link href={href} prefetch={false} className={tabClass}>
              <Icon className="size-5 text-foreground" aria-hidden="true" />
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

// src/components/layout/header/mobile-sheet.tsx
// What the phone's menu button opens. Loaded by mobile-menu.tsx once the page is ready.
"use client";

import {
  Building2,
  ClipboardCheck,
  Factory,
  FileText,
  Images,
  LayoutGrid,
  type LucideIcon,
  MapPin,
  Newspaper,
  Package,
  Phone,
  Wrench,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NamedIcon } from "@/components/icons/named-icon";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { useSiteSettings } from "@/components/providers/site-settings";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { siteConfig, whatsappLink } from "@/config/site";
import type { CatalogMenuItem } from "@/lib/catalog/menu";

const pageLinks: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Products", href: "/products", icon: LayoutGrid },
  { label: "Solutions", href: "/solutions", icon: Wrench },
  { label: "Industries", href: "/industries", icon: Factory },
  { label: "Blog", href: "/blog", icon: Newspaper },
  { label: "Activities", href: "/activities", icon: ClipboardCheck },
  { label: "Gallery", href: "/gallery", icon: Images },
  { label: "About us", href: "/about", icon: Building2 },
  { label: "Contact", href: "/contact", icon: MapPin },
  { label: "Track order", href: "/track", icon: Package },
];

/** `catalog`: live categories from the database (lib/catalog/menu.ts). */
export function MobileSheet({
  catalog,
  open,
  onOpenChange,
  onClosed,
}: {
  catalog: CatalogMenuItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Puts the keyboard back on the menu button. */
  onClosed: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[86vw] max-w-sm gap-0 p-0"
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onClosed();
        }}
      >
        <MenuBody catalog={catalog} />
      </SheetContent>
    </Sheet>
  );
}

/** Mounted only while the menu is open, so reading the address never holds up a page. */
function MenuBody({ catalog }: { catalog: CatalogMenuItem[] }) {
  const pathname = usePathname();
  const { contact } = useSiteSettings();
  return (
    <>
      <SheetHeader className="border-b bg-muted/40">
        <SheetTitle className="flex items-center gap-2.5">
          <Image
            src="/logo.png"
            alt=""
            width={64}
            height={48}
            className="h-8 w-auto"
          />
          {siteConfig.name}
        </SheetTitle>
      </SheetHeader>

      <nav
        aria-label="Mobile"
        className="flex-1 overflow-y-auto px-4 pb-4 [scrollbar-width:thin]"
      >
        <ul className="grid grid-cols-3 gap-2 pt-4">
          {pageLinks.map(({ label, href, icon: Icon }) => {
            const current =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <SheetClose asChild>
                  <Link
                    href={href}
                    prefetch={false}
                    aria-current={current ? "page" : undefined}
                    className="flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 text-xs font-medium transition-colors active:bg-primary/8 aria-[current=page]:border-primary/30 aria-[current=page]:bg-primary/8 aria-[current=page]:text-primary"
                  >
                    <Icon className="size-5 text-primary" aria-hidden="true" />
                    {label}
                  </Link>
                </SheetClose>
              </li>
            );
          })}
        </ul>

        <p className="flex items-center gap-2 pt-5 pb-1 text-xs font-semibold text-foreground/80">
          <span
            aria-hidden="true"
            className="h-0.5 w-4 rounded-full bg-amber-500"
          />
          Shop by category
        </p>
        <Accordion type="single" collapsible>
          {catalog.map((category) => {
            return (
              <AccordionItem key={category.slug} value={category.slug}>
                <AccordionTrigger className="items-center py-2 hover:no-underline aria-expanded:text-primary">
                  <span className="flex items-center gap-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/8 text-primary transition-colors group-aria-expanded/accordion-trigger:bg-primary group-aria-expanded/accordion-trigger:text-primary-foreground">
                      <NamedIcon name={category.icon} className="size-4" />
                    </span>
                    {category.name}
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <ul className="ml-4 space-y-0.5 border-l border-primary/20 pl-5">
                    {category.subcategories.slice(0, 8).map((sub) => (
                      <li key={sub.slug}>
                        <SheetClose asChild>
                          <Link
                            href={subcategoryHref(category.slug, sub.slug)}
                            prefetch={false}
                            className="flex justify-between gap-3 py-2 text-sm text-foreground/80 no-underline! active:text-primary"
                          >
                            {sub.name}
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {sub.count}
                            </span>
                          </Link>
                        </SheetClose>
                      </li>
                    ))}
                    <li>
                      <SheetClose asChild>
                        <Link
                          href={categoryHref(category.slug)}
                          prefetch={false}
                          className="block py-2 text-sm font-semibold text-primary no-underline!"
                        >
                          View all {category.count.toLocaleString()}
                        </Link>
                      </SheetClose>
                    </li>
                  </ul>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </nav>

      <div className="grid grid-cols-2 gap-2 border-t p-4">
        <SheetClose asChild>
          <Button asChild className="col-span-2 h-10 rounded-full">
            <Link href="/request-quote" prefetch={false}>
              <FileText aria-hidden="true" /> Request a quote
            </Link>
          </Button>
        </SheetClose>
        <Button asChild variant="outline">
          <a href={`tel:${contact.phone}`}>
            <Phone aria-hidden="true" /> Call
          </a>
        </Button>
        <Button asChild variant="outline">
          <a
            href={whatsappLink(contact.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsAppIcon className="size-4" /> WhatsApp
          </a>
        </Button>
      </div>
    </>
  );
}

// src/components/layout/store/header/mobile-menu.tsx
"use client";

import { ChevronRight, Menu, Phone } from "lucide-react";
import Link from "next/link";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { useSiteSettings } from "@/components/site-settings";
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
  SheetTrigger,
} from "@/components/ui/sheet";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { categoryIcon } from "@/config/category-icons";
import { siteConfig, whatsappLink } from "@/config/site";
import type { CatalogMenuItem } from "@/lib/catalog/menu";

const moreLinks = [
  { label: "Solutions", href: "/solutions" },
  { label: "Industries", href: "/industries" },
  { label: "Blog", href: "/blog" },
  { label: "Activities", href: "/activities" },
  { label: "Gallery", href: "/gallery" },
  { label: "Contact", href: "/contact" },
  { label: "Request a quote", href: "/request-quote" },
  { label: "Track order", href: "/track" },
];

/** `catalog`: live categories from the database (lib/catalog/menu.ts). */
export function MobileMenu({ catalog }: { catalog: CatalogMenuItem[] }) {
  const { contact } = useSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>
      </SheetTrigger>

      <SheetContent side="left" className="w-[86vw] max-w-sm gap-0 p-0">
        <SheetHeader className="border-b">
          <SheetTitle>{siteConfig.name}</SheetTitle>
        </SheetHeader>

        <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-4 pb-4">
          <p className="pt-4 pb-1 text-xs font-medium text-muted-foreground">
            Shop by category
          </p>
          <Accordion type="single" collapsible>
            {catalog.map((category) => {
              const Icon = categoryIcon(category.slug, category.icon);
              return (
                <AccordionItem key={category.slug} value={category.slug}>
                  <AccordionTrigger className="py-3">
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {category.name}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-0.5 pl-6">
                      {category.subcategories.slice(0, 8).map((sub) => (
                        <li key={sub.slug}>
                          <SheetClose asChild>
                            <Link
                              href={subcategoryHref(category.slug, sub.slug)}
                              prefetch={false}
                              className="flex justify-between py-1.5 text-sm text-muted-foreground"
                            >
                              {sub.name}
                              <span className="text-xs">{sub.count}</span>
                            </Link>
                          </SheetClose>
                        </li>
                      ))}
                      <li>
                        <SheetClose asChild>
                          <Link
                            href={categoryHref(category.slug)}
                            prefetch={false}
                            className="block py-1.5 text-sm text-primary"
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

          <ul className="mt-2 divide-y border-t">
            {moreLinks.map((link) => (
              <li key={link.href}>
                <SheetClose asChild>
                  <Link
                    href={link.href}
                    prefetch={false}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    {link.label}
                    <ChevronRight
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                </SheetClose>
              </li>
            ))}
          </ul>
        </nav>

        <div className="grid grid-cols-2 gap-2 border-t p-4">
          <Button asChild variant="outline">
            <a href={`tel:${contact.phone}`}>
              <Phone aria-hidden="true" /> Call
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon className="size-4" /> WhatsApp
            </a>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

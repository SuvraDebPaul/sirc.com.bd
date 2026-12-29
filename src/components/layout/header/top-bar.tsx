// src/components/layout/header/top-bar.tsx
import { Mail, Package, Phone, Truck } from "lucide-react";
import Link from "next/link";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Container } from "@/components/layout/container";
import { whatsappLink } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";
import { SearchBox } from "./search-box";

const linkClass =
  "flex items-center gap-1.5 transition-colors hover:text-primary [&_svg]:text-primary";

/**
 * Row 1 of the header. Visible on every screen size because it holds the search.
 * Extra items appear as the screen widens:
 *   < lg  : search only
 *   lg    : + phone, WhatsApp, track order
 *   xl    : + delivery message
 *   2xl   : + email
 */
export async function TopBar() {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  return (
    <div className="border-b bg-linear-to-r from-muted/50 via-background to-muted/50 text-xs text-muted-foreground">
      <Container className="flex h-12 items-center gap-6">
        <p className="hidden shrink-0 items-center gap-2 xl:flex">
          <Truck className="size-3.5 text-primary" aria-hidden="true" />
          Nationwide delivery · Cash on delivery
        </p>

        <SearchBox className="flex-1 lg:mx-auto lg:max-w-xl" />

        <ul className="hidden shrink-0 items-center gap-5 lg:flex">
          <li>
            <a href={`tel:${contact.phone}`} className={linkClass}>
              <Phone className="size-3.5" aria-hidden="true" />
              {contact.phoneDisplay}
            </a>
          </li>
          <li>
            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              <WhatsAppIcon className="size-3.5" />
              WhatsApp
            </a>
          </li>
          <li className="hidden 2xl:block">
            <a href={`mailto:${contact.email}`} className={linkClass}>
              <Mail className="size-3.5" aria-hidden="true" />
              {contact.email}
            </a>
          </li>
          <li>
            <Link href="/track" prefetch={false} className={linkClass}>
              <Package className="size-3.5" aria-hidden="true" />
              Track order
            </Link>
          </li>
        </ul>
      </Container>
    </div>
  );
}

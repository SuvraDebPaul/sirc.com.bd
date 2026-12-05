// src/components/layout/public/footer/site-footer.tsx
import { ArrowRight, Clock, FileText, Mail, MapPin, Phone } from "lucide-react";
import { cacheLife } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import type { ComponentType, ReactNode, SVGProps } from "react";
import {
  FacebookIcon,
  InstagramIcon,
  LinkedInIcon,
  XIcon,
  YouTubeIcon,
} from "@/components/icons/social-icons";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { catalogMenu, categoryHref } from "@/config/catalog-menu";
import { resourcesMenu } from "@/config/menus/resources-menu";
import { solutionsMenu } from "@/config/menus/solutions-menu";
import {
  contact,
  legalLinks,
  type NavLink,
  siteConfig,
  socialLinks,
  whatsappUrl,
} from "@/config/site";
import { Container } from "../../container";

/* ---------- column data (all derived from the same configs as the header) ---------- */

const productLinks: NavLink[] = [
  ...catalogMenu
    .slice(0, 6)
    .map((c) => ({ label: c.name, href: categoryHref(c.slug) })),
  { label: "All products", href: "/products" },
];

const solutionLinks: NavLink[] = [
  ...solutionsMenu.groups
    .slice(0, 6)
    .map((g) => ({ label: g.name, href: g.href })),
  { label: "All solutions", href: "/solutions" },
];

const companyLinks: NavLink[] = [
  { label: "About us", href: "/about" },
  { label: "Industries we serve", href: "/industries" },
  { label: resourcesMenu.blog.title, href: resourcesMenu.blog.href },
  {
    label: resourcesMenu.activities.title,
    href: resourcesMenu.activities.href,
  },
  { label: resourcesMenu.gallery.title, href: resourcesMenu.gallery.href },
  { label: "Contact us", href: "/contact" },
];

const socialIcons: Record<
  (typeof socialLinks)[number]["icon"],
  ComponentType<SVGProps<SVGSVGElement>>
> = {
  facebook: FacebookIcon,
  linkedin: LinkedInIcon,
  x: XIcon,
  instagram: InstagramIcon,
  youtube: YouTubeIcon,
};

/* ---------- footer ---------- */

export function SiteFooter() {
  return (
    // pb-16 on mobile keeps the bottom tab bar from covering the footer
    <footer className="border-t bg-muted/40 pb-16 lg:pb-0">
      <Container className="grid grid-cols-2 gap-x-6 gap-y-10 py-12 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1.2fr] lg:gap-8 lg:py-16">
        <BrandColumn />
        <FooterColumn title="Products" links={productLinks} />
        <FooterColumn title="Solutions" links={solutionLinks} />
        <FooterColumn title="Company" links={companyLinks} />
        <ContactColumn />
      </Container>

      <div className="border-t">
        <Container className="flex flex-col gap-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <CopyrightYear /> {siteConfig.logoTitle}. All rights reserved.
          </p>
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {legalLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  prefetch={false}
                  className="transition-colors hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </div>

      <WhatsAppButton />
    </footer>
  );
}

/* ---------- building blocks ---------- */

function BrandColumn() {
  const socials = socialLinks.filter((s) => s.href);

  return (
    <div className="col-span-2 space-y-5 lg:col-span-1">
      <Link
        href="/"
        aria-label={`${siteConfig.name} home`}
        className="inline-block"
      >
        <Image
          src="/logo.png"
          alt=""
          width={128}
          height={96}
          className="h-16 w-auto"
        />
      </Link>
      <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
        {siteConfig.description}
      </p>
      {socials.length > 0 && (
        <ul className="flex gap-2">
          {socials.map((social) => {
            const Icon = socialIcons[social.icon];
            return (
              <li key={social.label}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="grid size-9 place-items-center rounded-full border bg-background text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  <Icon className="size-4" />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ColumnHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-5 text-xs font-semibold tracking-wider uppercase after:mt-2 after:block after:h-0.5 after:w-8 after:bg-primary">
      {children}
    </h2>
  );
}

function FooterColumn({ title, links }: { title: string; links: NavLink[] }) {
  return (
    <nav aria-label={title}>
      <ColumnHeading>{title}</ColumnHeading>
      <ul className="space-y-2.5 text-sm">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              prefetch={false}
              className="text-muted-foreground transition-colors hover:text-primary"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ContactColumn() {
  const rows = [
    { icon: Phone, label: contact.phoneDisplay, href: `tel:${contact.phone}` },
    { icon: Mail, label: contact.email, href: `mailto:${contact.email}` },
    { icon: MapPin, label: contact.address },
    { icon: Clock, label: contact.hours },
  ];

  return (
    <div className="col-span-2 lg:col-span-1">
      <ColumnHeading>Talk to an engineer</ColumnHeading>
      <ul className="space-y-3 text-sm">
        {rows.map(({ icon: Icon, label, href }) => (
          <li key={label} className="flex items-center gap-3">
            <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
            {href ? (
              <a
                href={href}
                className="font-medium transition-colors hover:text-primary"
              >
                {label}
              </a>
            ) : (
              <span className="text-muted-foreground">{label}</span>
            )}
          </li>
        ))}
      </ul>
      <Button
        asChild
        className="mt-6 h-10 w-full rounded-full sm:w-auto lg:w-full"
      >
        <Link href="/request-quote" prefetch={false}>
          <FileText aria-hidden="true" />
          Request a quotation
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

/** Floating WhatsApp button on desktop (mobile already has it in the bottom tab bar). */
function WhatsAppButton() {
  return (
    <a
      href={whatsappUrl()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed right-6 bottom-6 z-40 hidden size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105 lg:grid"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}

/**
 * Cached so the footer stays part of the static page (Cache Components treats
 * `new Date()` as request-time data otherwise). `max` re-checks about monthly,
 * which is plenty for a year.
 */
async function CopyrightYear() {
  "use cache";
  cacheLife("max");
  return <>{new Date().getFullYear()}</>;
}

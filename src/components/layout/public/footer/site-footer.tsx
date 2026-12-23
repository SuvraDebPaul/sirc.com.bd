// src/components/layout/public/footer/site-footer.tsx
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Banknote,
  Clock,
  FileText,
  Mail,
  MapPin,
  Phone,
  Truck,
} from "lucide-react";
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
import { categoryHref } from "@/config/catalog-menu";
import { resourcesMenu } from "@/config/menus/resources-menu";
import {
  type SolutionSummary,
  solutionHref,
} from "@/config/menus/solutions-menu";
import {
  legalLinks,
  type NavLink,
  type SocialKey,
  siteConfig,
  whatsappLink,
} from "@/config/site";
import { type CatalogMenuItem, getCatalogMenu } from "@/lib/catalog/menu";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { getSiteSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { Container } from "../../container";

/* ---------- data (derived from the same configs as the header) ---------- */

/** The first six categories (in menu order), from the database. */
const productLinksFor = (catalog: CatalogMenuItem[]): NavLink[] => [
  ...catalog
    .slice(0, 6)
    .map((c) => ({ label: c.name, href: categoryHref(c.slug) })),
  { label: "All products", href: "/products" },
];

/** The first six solution areas (in menu order), from the database. */
const solutionLinksFor = (solutions: SolutionSummary[]): NavLink[] => [
  ...solutions
    .slice(0, 6)
    .map((s) => ({ label: s.name, href: solutionHref(s.slug) })),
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

/** Reasons to buy, shown as a strip at the top of the dark footer. */
const trustPoints = [
  {
    icon: BadgeCheck,
    title: "Original brands",
    text: "Fluke, Hioki, Megger, Testo and more",
  },
  {
    icon: Award,
    title: "Calibration & testing",
    text: "On site or in our lab",
  },
  {
    icon: Truck,
    title: "Nationwide delivery",
    text: "Anywhere in Bangladesh",
  },
  {
    icon: Banknote,
    title: "Cash on delivery",
    text: "Pay when it arrives",
  },
];

/** Each network's icon + the brand colour its circle fills with on hover/focus. */
const socialIcons: Record<
  SocialKey,
  { Icon: ComponentType<SVGProps<SVGSVGElement>>; hover: string }
> = {
  facebook: {
    Icon: FacebookIcon,
    hover:
      "hover:border-[#1877F2] hover:bg-[#1877F2] focus-visible:border-[#1877F2] focus-visible:bg-[#1877F2]",
  },
  linkedin: {
    Icon: LinkedInIcon,
    hover:
      "hover:border-[#0A66C2] hover:bg-[#0A66C2] focus-visible:border-[#0A66C2] focus-visible:bg-[#0A66C2]",
  },
  // X's brand colour is black, which disappears on the dark footer, so invert it.
  x: {
    Icon: XIcon,
    hover:
      "hover:border-white hover:bg-white hover:text-black focus-visible:border-white focus-visible:bg-white focus-visible:text-black",
  },
  instagram: {
    Icon: InstagramIcon,
    hover:
      "hover:border-transparent hover:bg-[linear-gradient(45deg,#F58529,#DD2A7B,#8134AF,#515BD4)] focus-visible:border-transparent focus-visible:bg-[linear-gradient(45deg,#F58529,#DD2A7B,#8134AF,#515BD4)]",
  },
  youtube: {
    Icon: YouTubeIcon,
    hover:
      "hover:border-[#FF0000] hover:bg-[#FF0000] focus-visible:border-[#FF0000] focus-visible:bg-[#FF0000]",
  },
};

/**
 * Shared social-icon animation: the circle lifts and gets a glow, the icon turns white
 * and pops slightly. Keyboard focus gets the same effect. Motion is skipped for people
 * who turned on "reduce motion" in their OS.
 */
const socialLinkClass =
  "group grid size-9 place-items-center rounded-full border text-muted-foreground outline-none transition-all duration-300 hover:-translate-y-1 hover:text-white hover:shadow-lg hover:shadow-black/40 focus-visible:-translate-y-1 focus-visible:text-white motion-reduce:transition-none motion-reduce:hover:translate-y-0";

const socialIconClass =
  "size-4 transition-transform duration-300 group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transition-none";

/* ---------- footer ---------- */

export async function SiteFooter() {
  const [catalog, solutions, { company }] = await Promise.all([
    getCatalogMenu(),
    getPublishedSolutions(),
    getSiteSettings(),
  ]);
  const productLinks = productLinksFor(catalog);
  const solutionLinks = solutionLinksFor(solutions);
  return (
    <footer>
      <CtaBand />

      {/*
        `dark` switches everything inside to the dark-theme colours from globals.css
        (background, text, borders, and the lighter red primary), so no new colours
        are needed. pb-16 on mobile keeps the bottom tab bar off the legal links.
      */}
      <div className="dark bg-background pb-16 text-foreground lg:pb-0">
        <TrustStrip />

        <Container className="grid grid-cols-2 gap-x-6 gap-y-10 py-14 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1.2fr] lg:gap-8">
          <BrandColumn />
          <FooterColumn title="Products" links={productLinks} />
          <FooterColumn title="Solutions" links={solutionLinks} />
          <FooterColumn title="Company" links={companyLinks} />
          <ContactColumn />
        </Container>

        <div className="border-t">
          <Container className="flex flex-col gap-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              © <CopyrightYear /> {company.legalName || siteConfig.logoTitle}.
              All rights reserved.
              {company.tradeLicence
                ? ` Trade licence / BIN: ${company.tradeLicence}`
                : null}
            </p>
            {/* Clear of the floating WhatsApp button until the margins are wide enough */}
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:pr-12 min-[1700px]:pr-0">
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
      </div>

      <WhatsAppButton />
    </footer>
  );
}

/* ---------- sections ---------- */

/** Brand-red call to action above the dark footer. */
async function CtaBand() {
  const { contact } = await getSiteSettings();
  return (
    <section className="bg-primary text-primary-foreground">
      <Container className="flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between lg:py-12">
        <div className="max-w-xl">
          <p className="text-xs font-semibold tracking-wider text-primary-foreground/70 uppercase">
            Talk to an engineer
          </p>
          <h2 className="mt-2 font-heading text-2xl font-bold tracking-tight md:text-3xl">
            Need a price or a calibration?
          </h2>
          <p className="mt-2 text-sm text-primary-foreground/80">
            Send us your requirement and an engineer will reply with a written
            quotation.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            asChild
            size="lg"
            className="h-11 rounded-full bg-primary-foreground px-6 text-primary hover:bg-primary-foreground/90"
          >
            <Link href="/request-quote" prefetch={false}>
              <FileText aria-hidden="true" />
              Request a quotation
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="h-11 rounded-full border-primary-foreground/40 bg-transparent px-6 text-primary-foreground shadow-none hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <a
              href={whatsappLink(contact.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon className="size-4" />
              Chat on WhatsApp
            </a>
          </Button>
        </div>
      </Container>
    </section>
  );
}

function TrustStrip() {
  return (
    <div className="border-b">
      <Container className="grid grid-cols-2 gap-6 py-8 lg:grid-cols-4">
        {trustPoints.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block text-xs text-muted-foreground">
                {text}
              </span>
            </span>
          </div>
        ))}
      </Container>
    </div>
  );
}

/* ---------- columns ---------- */

async function BrandColumn() {
  // Profiles set on /admin/settings; networks without a link are left out
  const { social: socials } = await getSiteSettings();

  return (
    <div className="col-span-2 space-y-5 lg:col-span-1">
      {/* White tile: the logo's dark red text needs a light background to stay readable */}
      <Link
        href="/"
        aria-label={`${siteConfig.name} home`}
        className="inline-flex items-center gap-3 rounded-xl bg-white p-2.5 pr-4"
      >
        <Image
          src="/logo.png"
          alt=""
          width={128}
          height={96}
          className="h-12 w-auto"
        />
        <span className="flex flex-col leading-tight text-zinc-900">
          <span className="font-heading text-sm font-bold tracking-wide uppercase">
            {siteConfig.logoTitle}
          </span>
          <span className="text-[11px] text-zinc-500">
            {siteConfig.logoSubtitle}
          </span>
        </span>
      </Link>

      <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
        {siteConfig.description}
      </p>

      {socials.length > 0 && (
        <ul className="flex gap-2">
          {socials.map((social) => {
            const { Icon, hover } = socialIcons[social.key];
            const external = social.href.startsWith("http");
            return (
              <li key={social.label}>
                <a
                  href={social.href}
                  aria-label={social.label}
                  {...(external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className={cn(socialLinkClass, hover)}
                >
                  <Icon className={socialIconClass} />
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
              className="group inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowRight
                className="size-3 -translate-x-1 text-primary opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100"
                aria-hidden="true"
              />
              <span className="-ml-4.5 transition-[margin] group-hover:ml-0">
                {link.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

async function ContactColumn() {
  const { contact, company } = await getSiteSettings();
  const rows = [
    { icon: Phone, label: contact.phoneDisplay, href: `tel:${contact.phone}` },
    {
      icon: WhatsAppIcon,
      label: "Chat on WhatsApp",
      href: whatsappLink(contact.whatsapp),
    },
    { icon: Mail, label: contact.email, href: `mailto:${contact.email}` },
    { icon: MapPin, label: contact.address, href: company.mapUrl || undefined },
    { icon: Clock, label: contact.hours },
  ];

  return (
    <div className="col-span-2 lg:col-span-1">
      <ColumnHeading>Get in touch</ColumnHeading>
      <ul className="space-y-3 text-sm">
        {rows.map(({ icon: Icon, label, href }) => (
          <li key={label} className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            {href ? (
              <a
                href={href}
                {...(href.startsWith("http")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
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
    </div>
  );
}

/** Floating WhatsApp button on desktop (mobile already has it in the bottom tab bar). */
async function WhatsAppButton() {
  const { contact } = await getSiteSettings();
  return (
    <a
      href={whatsappLink(contact.whatsapp)}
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
 * `new Date()` as request-time data otherwise). `max` re-checks about monthly.
 */
async function CopyrightYear() {
  "use cache";
  cacheLife("max");
  return <>{new Date().getFullYear()}</>;
}

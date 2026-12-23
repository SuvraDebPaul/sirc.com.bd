// src/app/(public)/contact/page.tsx
import { Clock, Mail, MapPin, Phone, Wrench } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { SectionHeading } from "@/components/catalog/section-heading";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { LinkCard } from "@/components/content/parts";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Container } from "@/components/layout/container";
import { iconByName } from "@/config/category-icons";
import { pagePicture } from "@/config/showcase";
import { whatsappLink } from "@/config/site";
import { getPublishedIndustries } from "@/lib/content/industries";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import { openGraph } from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";
import { QuoteForm } from "../request-quote/quote-form";

export const metadata: Metadata = {
  title: "Contact us in Chattogram, Bangladesh",
  description:
    "Call, WhatsApp or email SIRC Engineering, or send us a message about instruments, calibration and testing.",
  alternates: { canonical: "/contact" },
  openGraph: openGraph({ url: "/contact" }),
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ContactPage({ searchParams }: Props) {
  const [{ contact, company }, services] = await Promise.all([
    getSiteSettings(),
    getPublishedServices(),
  ]);
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Contact" }]}
        eyebrow="Contact"
        title="Talk to an engineer"
        description="Questions about an instrument, a calibration or a job on site? Reach us the way that suits you; we reply during working hours."
        image={
          <HeroPicture
            picture={pagePicture("contact")}
            alt="Multimeter, thermal camera and clamp meter"
          />
        }
      />
      <Container className="grid gap-10 py-10 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-14 lg:py-14">
        <div className="space-y-3">
          <Channel
            icon={<Phone />}
            title="Call us"
            text={contact.phoneDisplay}
            href={`tel:${contact.phone}`}
          />
          <Channel
            icon={<WhatsAppIcon />}
            title="WhatsApp"
            text="Fastest for photos, model numbers and quick questions"
            href={whatsappUrl("Hello SIRC, I have a question.")}
            external
          />
          <Channel
            icon={<Mail />}
            title="Email"
            text={contact.email}
            href={`mailto:${contact.email}`}
          />
          <Channel
            icon={<MapPin />}
            title="Address"
            text={contact.address}
            href={company.mapUrl || undefined}
            external
          />
          <Channel icon={<Clock />} title="Hours" text={contact.hours} />
        </div>

        <section
          aria-label="Send a message"
          className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8"
        >
          <Suspense fallback={<QuoteForm />}>
            <ContactForm searchParams={searchParams} />
          </Suspense>
        </section>
      </Container>
      <section aria-labelledby="ask-about" className="border-t bg-muted/30">
        <Container className="py-12 lg:py-16">
          <SectionHeading
            id="ask-about"
            eyebrow="Before you write"
            title="What we can help with"
            text="Your question may already have a page."
            action={{ label: "All solutions", href: "/solutions" }}
          />
          <ul className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.slice(0, 3).map((s) => (
              <li key={s.slug}>
                <LinkCard
                  href={serviceHref(s.slug)}
                  icon={iconByName(s.icon, Wrench)}
                  cover={s.coverImage}
                  title={s.title}
                  text={s.summary}
                />
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}

async function ContactForm({ searchParams }: Props) {
  const { industry } = await searchParams;
  const slug = Array.isArray(industry) ? industry[0] : industry;
  const name = slug
    ? (await getPublishedIndustries()).find((i) => i.slug === slug)?.name
    : undefined;
  return (
    <QuoteForm
      defaultMessage={
        name ? `Our industry: ${name}. We need help with: ` : undefined
      }
    />
  );
}

function Channel({
  icon,
  title,
  text,
  href,
  external,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  href?: string;
  external?: boolean;
}) {
  const body = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-foreground">{title}</span>
        <span className="block text-sm break-words text-muted-foreground">
          {text}
        </span>
      </span>
    </>
  );
  const cls = "flex items-center gap-4 rounded-2xl border bg-card p-4";
  return href ? (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`${cls} transition-colors hover:border-primary/40`}
    >
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

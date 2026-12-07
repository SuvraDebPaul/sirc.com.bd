// src/app/(public)/contact/page.tsx
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { industriesMenu } from "@/config/menus/industries-menu";
import { whatsappLink } from "@/config/site";
import { company } from "@/content/company";
import { getSiteSettings } from "@/lib/settings";
import { QuoteForm } from "../request-quote/quote-form";

export const metadata: Metadata = {
  title: "Contact us",
  description:
    "Call, WhatsApp or email SIRC Engineering, or send us a message about instruments, calibration and testing.",
  alternates: { canonical: "/contact" },
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ContactPage({ searchParams }: Props) {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Contact" }]}
        badge={
          <HeroIconBadge>
            <MessageCircle />
          </HeroIconBadge>
        }
        eyebrow="Contact"
        title="Talk to an engineer"
        description="Questions about an instrument, a calibration or a job on site? Reach us the way that suits you; we reply during working hours."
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
            icon={<MessageCircle />}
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
            text={company.addressLines.join(", ")}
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
    </>
  );
}

async function ContactForm({ searchParams }: Props) {
  const { industry } = await searchParams;
  const slug = Array.isArray(industry) ? industry[0] : industry;
  const name = industriesMenu.groups.find((g) => g.slug === slug)?.name;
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

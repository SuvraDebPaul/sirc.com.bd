// src/components/content/parts.tsx
// Small building blocks shared by the company, solution, industry and resource pages.
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Mail,
  Phone,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { whatsappLink } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { PostCover } from "./post-cover";

/** Card linking to another page: icon, title, text, arrow. */
export function LinkCard({
  href,
  icon: Icon,
  cover,
  eyebrow,
  title,
  text,
  className,
}: {
  href: string;
  icon?: LucideIcon;
  /** Cover image across the top of the card. */
  cover?: string | null;
  eyebrow?: string;
  title: string;
  text?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={cn(
        "group flex h-full flex-col rounded-2xl border bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md sm:p-6",
        cover && "overflow-hidden",
        className,
      )}
    >
      <PostCover
        src={cover ?? null}
        className="-mx-5 -mt-5 mb-5 sm:-mx-6 sm:-mt-6"
      />
      {Icon ? (
        <span
          className={cn(
            "grid size-11 place-items-center rounded-xl transition-colors",
            cover
              ? // Sits on the lower edge of the picture
                "relative -mt-11 bg-primary text-primary-foreground ring-4 ring-card"
              : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground",
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
      ) : null}
      {eyebrow ? (
        <p
          className={cn(
            "text-xs font-semibold tracking-[0.14em] text-primary uppercase",
            Icon && "mt-4",
          )}
        >
          {eyebrow}
        </p>
      ) : null}
      <h3
        className={cn(
          "font-heading text-lg leading-snug font-semibold text-foreground group-hover:text-primary",
          Icon && !eyebrow ? "mt-4" : "mt-1",
        )}
      >
        {title}
      </h3>
      {text ? (
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
          {text}
        </p>
      ) : (
        <span className="flex-1" />
      )}
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
        Learn more
        <ArrowRight
          className="size-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}

/** Bullet list with check marks. */
export function CheckList({
  items,
  columns = 1,
}: {
  items: string[];
  columns?: 1 | 2;
}) {
  return (
    <ul
      className={cn(
        "grid gap-x-8 gap-y-2.5 text-[15px]",
        columns === 2 && "sm:grid-cols-2",
      )}
    >
      {items.map((item) => (
        <li key={item} className="flex gap-2.5 leading-snug">
          <Check
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="text-foreground/90">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** Numbered steps, e.g. "How it works". */
export function Steps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.title} className="rounded-2xl border bg-card p-5">
          <span className="font-heading text-3xl font-semibold text-primary/30 tabular-nums">
            {String(i + 1).padStart(2, "0")}
          </span>
          <h3 className="mt-2 font-semibold text-foreground">{s.title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {s.body}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** FAQ with native <details>: no JavaScript needed. */
export function Faqs({
  faqs,
}: {
  faqs: { question: string; answer: ReactNode }[];
}) {
  return (
    <div className="divide-y rounded-2xl border bg-card">
      {faqs.map((f) => (
        <details key={f.question} className="group px-5 py-4 sm:px-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground [&::-webkit-details-marker]:hidden">
            {f.question}
            <span
              className="grid size-6 shrink-0 place-items-center rounded-full border text-muted-foreground transition-transform group-open:rotate-45"
              aria-hidden="true"
            >
              +
            </span>
          </summary>
          <div className="mt-3 leading-relaxed text-muted-foreground">
            {f.answer}
          </div>
        </details>
      ))}
    </div>
  );
}

/** Section wrapper with a small heading. */
export function Section({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("scroll-mt-28", className)}>
      <h2
        id={id}
        className="mb-5 font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Sidebar card: primary action plus phone, WhatsApp, email and hours. */
export function ContactCard({
  title = "Talk to an engineer",
  text = "Tell us about the job and we'll reply with a plan and a quotation.",
  action,
  whatsappMessage = "Hello SIRC, I'd like to discuss a job.",
}: {
  title?: string;
  text?: string;
  action: { label: string; href: string };
  whatsappMessage?: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        {text}
      </p>
      <Button
        asChild
        className="mt-4 h-11 w-full rounded-full shadow-md shadow-primary/20"
      >
        <Link href={action.href} prefetch={false}>
          {action.label}
        </Link>
      </Button>
      <ContactLinks
        message={whatsappMessage}
        className="mt-5 border-t pt-4 text-sm"
      />
    </div>
  );
}

/** Small pill links, e.g. product categories. */
export function PillLinks({
  links,
}: {
  links: { label: string; href: string; count?: number }[];
}) {
  return (
    <ul className="flex flex-wrap gap-2">
      {links.map((l) => (
        <li key={l.href}>
          <Link
            href={l.href}
            prefetch={false}
            className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary"
          >
            {l.label}
            {l.count ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                {l.count}
              </span>
            ) : null}
            <ArrowUpRight
              className="size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Phone, WhatsApp, email and opening hours, under each other. */
export async function ContactLinks({
  message,
  className,
}: {
  /** Ready in WhatsApp. */
  message: string;
  className?: string;
}) {
  const { contact } = await getSiteSettings();
  return (
    <ul className={cn("space-y-2.5", className)}>
      <li>
        <a
          href={`tel:${contact.phone}`}
          className="flex items-center gap-2.5 hover:text-primary"
        >
          <Phone className="size-4 text-muted-foreground" aria-hidden="true" />
          {contact.phoneDisplay}
        </a>
      </li>
      <li>
        <a
          href={whatsappLink(contact.whatsapp, message)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 hover:text-primary"
        >
          <WhatsAppIcon className="size-4 text-[#25D366]" />
          Chat on WhatsApp
        </a>
      </li>
      <li>
        <a
          href={`mailto:${contact.email}`}
          className="flex items-center gap-2.5 hover:text-primary"
        >
          <Mail className="size-4 text-muted-foreground" aria-hidden="true" />
          {contact.email}
        </a>
      </li>
      <li className="flex items-center gap-2.5 text-muted-foreground">
        <Clock className="size-4" aria-hidden="true" />
        {contact.hours}
      </li>
    </ul>
  );
}

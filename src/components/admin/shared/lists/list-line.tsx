// src/components/admin/shared/lists/list-line.tsx
// One record on a back-office list: who, its status and details, the amount, and what can be
// done with it. Shared by the to-do page and the list pages; needs an @container around it.

import { Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Thumb } from "@/components/admin/shared/thumb";
import { toneClass } from "@/lib/admin/shared/labels";
import { whatsappTo } from "@/lib/admin/shared/messages";
import { cn } from "@/lib/utils";

/** A titled part of the list. */
export function LineGroup({
  title,
  count,
  dot,
  children,
}: {
  title: string;
  count?: number;
  /** Colour of the dot before the title. */
  dot?: string;
  children: ReactNode;
}) {
  return (
    <div className="px-2 pt-4 pb-2 not-first:border-border/60 [&+&]:border-t">
      <h2 className="flex items-center gap-2 px-3 pb-1.5 font-heading text-sm font-semibold">
        {dot ? (
          <span aria-hidden="true" className={cn("size-2 rounded-full", dot)} />
        ) : null}
        {title}
        {count === undefined ? null : (
          <span className="font-sans text-xs font-medium text-muted-foreground tabular-nums">
            {count}
          </span>
        )}
      </h2>
      <ul>{children}</ul>
    </div>
  );
}

const initials = (name: string) => {
  const [a = "", b = ""] = name.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/);
  return (a.charAt(0) + b.charAt(0)).toUpperCase();
};

/** A product's photo, else the first letters of the name. */
export const NameTile = ({
  name,
  image,
  className,
}: {
  name: string;
  image?: string | null;
  className?: string;
}) => (
  <span
    aria-hidden="true"
    className={cn(
      "grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f3eeed] text-[13px] font-semibold text-[#6d4a45]",
      className,
    )}
  >
    {image ? <Thumb src={image} className="bg-white" /> : initials(name)}
  </span>
);

/** Small round-cornered button for an icon on a line. */
export const lineAction =
  "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 data-open:bg-foreground/[0.07] data-open:text-foreground";

/** Holds a missing button's place, so the others line up down the list. */
export const LineGap = () => (
  <span className="w-9 shrink-0 @max-[46rem]:hidden" />
);

export function ListLine({
  href,
  title,
  image,
  tile,
  label,
  tone,
  detail,
  about,
  note,
  more,
  amount,
  when,
  children,
}: {
  href: string;
  title: string;
  image?: string | null;
  /** In place of the photo or letters. */
  tile?: ReactNode;
  /** The coloured label, first on the second row. */
  label: string;
  tone: keyof typeof toneClass;
  detail: ReactNode;
  /** A row of its own in the normal text colour, e.g. what a lead asks for. */
  about?: ReactNode;
  /** Written by staff. */
  note?: string | null;
  /** Anything else, below the text. */
  more?: ReactNode;
  amount?: string | null;
  /** Under the amount, or in its place. */
  when?: ReactNode;
  /** The buttons. */
  children: ReactNode;
}) {
  const side = (className: string) =>
    amount || when ? (
      <span className={cn("shrink-0 text-right tabular-nums", className)}>
        {amount ? (
          <span className="block text-sm font-semibold">{amount}</span>
        ) : null}
        {when ? (
          <span className="block text-[13px] whitespace-nowrap text-muted-foreground">
            {when}
          </span>
        ) : null}
      </span>
    ) : null;
  return (
    <li className="flex items-start gap-3.5 rounded-xl px-3 py-3 transition-colors hover:bg-[#f9f7f7] @[46rem]:items-center">
      {tile ?? <NameTile name={title} image={image} />}
      <div className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-2 @[46rem]:flex-row @[46rem]:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <Link
              href={href}
              className="line-clamp-2 min-w-0 rounded text-sm font-semibold underline-offset-4 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              {title}
            </Link>
            {side("@[46rem]:hidden")}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-medium",
                toneClass[tone],
              )}
            >
              {label}
            </span>
            <span className="min-w-0">{detail}</span>
          </p>
          {about ? (
            <p className="mt-1 line-clamp-2 text-[13px]">{about}</p>
          ) : null}
          {note ? (
            <p className="mt-1.5 border-l-2 border-amber-400 pl-2.5 text-[13px] whitespace-pre-wrap">
              {note}
            </p>
          ) : null}
          {more}
        </div>
        {side("@max-[46rem]:hidden")}
        <div className="flex shrink-0 items-center gap-0.5 @max-[46rem]:-ml-2 @max-[46rem]:flex-wrap @[46rem]:w-[16.5rem] @[46rem]:justify-end">
          {children}
        </div>
      </div>
    </li>
  );
}

/** The next step, first of a line's buttons. */
export const LineStep = ({
  href,
  label,
  title,
}: {
  href: string;
  label: string;
  title: string;
}) => (
  <Link
    href={href}
    className="mr-1.5 inline-flex h-8 items-center rounded-lg border bg-background px-3 text-[13px] font-medium whitespace-nowrap shadow-xs outline-none transition-colors hover:border-primary/40 hover:text-primary focus-visible:ring-4 focus-visible:ring-primary/15 @max-[46rem]:order-last @max-[46rem]:mr-0 @max-[46rem]:ml-auto"
  >
    {label}
    <span className="sr-only">: {title}</span>
  </Link>
);

export const LineContact = ({
  phone,
  email,
  message,
  title,
}: {
  phone: string | null;
  /** For those without a phone number. */
  email?: string | null;
  /** Opens in WhatsApp, for staff to check and send; none for no WhatsApp button. */
  message: string | null;
  title: string;
}) => (
  <>
    {phone ? (
      <a
        href={`tel:${phone}`}
        className={lineAction}
        title="Call"
        aria-label={`Call ${title}`}
      >
        <Phone className="size-4" aria-hidden="true" />
      </a>
    ) : email ? (
      <a
        href={`mailto:${email}`}
        className={lineAction}
        title="Email"
        aria-label={`Email ${title}`}
      >
        <Mail className="size-4" aria-hidden="true" />
      </a>
    ) : (
      <LineGap />
    )}
    {phone && message ? (
      <a
        href={whatsappTo(phone, message)}
        target="_blank"
        rel="noopener noreferrer"
        className={lineAction}
        title="WhatsApp, with a message ready"
        aria-label={`WhatsApp ${title}`}
      >
        <MessageCircle className="size-4" aria-hidden="true" />
      </a>
    ) : (
      <LineGap />
    )}
  </>
);

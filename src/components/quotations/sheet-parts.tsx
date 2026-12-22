// src/components/quotations/sheet-parts.tsx
// The pieces every on-screen document is built from (quotation, invoice, money receipt,
// challan), matching the PDFs in src/lib/quotations/pdf.tsx. Server components.
// Layout follows the sheet's own width (@container), as it sits beside a sidebar.
import { Mail, Smartphone } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import type { PoRef } from "@/lib/customer-po/po";
import type { DocSigner } from "@/lib/documents/signer";
import { formatDay } from "@/lib/quotations/dates";
import type { QuotationDoc } from "@/lib/quotations/document";
import { plainLabel } from "@/lib/quotations/text";
import { cn } from "@/lib/utils";

type Seller = QuotationDoc["seller"];

export const sheetLabel =
  "text-[11px] font-semibold tracking-wider text-muted-foreground uppercase";
const brandLabel =
  "text-[11px] font-semibold tracking-wider text-primary uppercase";
/** Table header: a tinted band with a maroon line under it. */
export const sheetHead =
  "border-b-[1.5px] border-primary bg-primary/[0.04] text-[11px] font-semibold tracking-wider text-primary uppercase [&_th]:px-3 [&_th]:py-2.5 [&_th]:align-middle";

/** Corner ribbon, like Zoho's "Overdue" / "Paid" / "Draft" stamp. */
export type Ribbon = {
  label: string;
  tone: "green" | "red" | "gray" | "blue" | "amber";
};

const ribbonTone: Record<Ribbon["tone"], string> = {
  green: "bg-emerald-600",
  red: "bg-red-600",
  gray: "bg-zinc-500",
  blue: "bg-sky-600",
  amber: "bg-amber-500",
};

/** The paper: title with the amber rule, logo, and the company's details at the foot. */
export function SheetFrame({
  kind,
  number,
  seller,
  ribbon,
  className,
  children,
}: {
  kind: string;
  number: string;
  seller: Seller;
  ribbon?: Ribbon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article
      className={cn(
        "@container relative min-w-0 overflow-hidden rounded-2xl border bg-background text-sm shadow-xs",
        className,
      )}
    >
      {ribbon ? (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-5 -left-9 w-36 -rotate-45 py-1 text-center text-[11px] font-semibold tracking-wider text-white uppercase shadow-sm",
            ribbonTone[ribbon.tone],
          )}
        >
          {ribbon.label}
        </div>
      ) : null}
      {/* With a ribbon, the title starts below its corner */}
      <div className={cn("p-5 @xl:p-8", ribbon && "pt-16 @xl:pt-16")}>
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-heading text-xl font-light tracking-[0.14em] text-primary uppercase @xl:text-3xl">
              {kind}
            </p>
            <span
              aria-hidden="true"
              className="mt-2 block h-0.5 w-11 bg-[#f0a32f]"
            />
            <p className="mt-2 font-mono text-[13px] font-semibold">{number}</p>
          </div>
          <Image
            src="/logo.png"
            alt={seller.name}
            width={128}
            height={96}
            className="h-12 w-auto shrink-0 @xl:h-16"
          />
        </header>
        {children}
      </div>
      <footer className="border-t bg-primary/[0.04] px-5 py-3 text-xs text-muted-foreground @xl:px-8">
        <p>
          <span className="font-semibold text-foreground">{seller.name}</span>
          {seller.address ? ` · ${seller.address}` : ""}
        </p>
        <p>
          {[
            seller.website,
            seller.email,
            seller.phone,
            seller.tradeLicence &&
              `Trade licence / BIN: ${seller.tradeLicence}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </footer>
    </article>
  );
}

/** Tinted strip of dates and references; empty ones are skipped. */
export function MetaStrip({ cells }: { cells: [string, string | null][] }) {
  return (
    <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-primary/[0.04] px-4 py-3 @xl:flex @xl:gap-0 @xl:px-0">
      {cells
        .filter(([, value]) => value)
        .map(([name, value]) => (
          <div
            key={name}
            className="min-w-0 @xl:flex-1 @xl:border-l @xl:px-4 @xl:first:border-l-0"
          >
            <dt className={sheetLabel}>{plainLabel(name)}</dt>
            <dd className="mt-0.5 font-semibold break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

/** Phone or email with its icon, as a link. */
export function ContactLine({
  icon,
  text,
}: {
  icon: "phone" | "mail";
  text: string;
}) {
  if (!text) return null;
  const Icon = icon === "phone" ? Smartphone : Mail;
  return (
    <a
      href={
        icon === "phone"
          ? `tel:${text.replace(/[^\d+]/g, "")}`
          : `mailto:${text}`
      }
      className="mt-0.5 flex w-fit max-w-full items-center gap-1.5 text-muted-foreground hover:text-primary"
    >
      <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 break-words">{text}</span>
    </a>
  );
}

/** The customer on the left, the person to call at SIRC on the right. */
export function Parties({
  label,
  to,
  contactName,
  signer,
  seller,
}: {
  label: string;
  to: { name: string; company: string | null; address: string | null };
  contactName: string | null;
  signer: DocSigner | null;
  seller: Seller;
}) {
  return (
    <div className="mt-6 grid gap-5 @xl:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <p className={brandLabel}>{label}</p>
        <p className="mt-1 text-base font-semibold">{to.company || to.name}</p>
        {contactName ? <p>{contactName}</p> : null}
        {to.address ? (
          <p className="whitespace-pre-line text-muted-foreground">
            {to.address}
          </p>
        ) : null}
      </div>
      <div className="min-w-0">
        <p className={brandLabel}>SIRC Contacts</p>
        <p className="mt-1 text-base font-semibold">
          {signer?.name ?? "Sales team"}
        </p>
        {signer?.designation ? <p>{signer.designation}</p> : null}
        <ContactLine icon="phone" text={signer?.phone || seller.phone} />
        <ContactLine icon="mail" text={signer?.email || seller.email} />
      </div>
    </div>
  );
}

/** Amber box for what must not be missed: kind attention, or who receives the goods. */
export function Highlight({
  label,
  title,
  text,
  aside,
}: {
  label?: string;
  title?: string;
  text?: ReactNode;
  aside?: { label: string; title: string; text?: string | null } | null;
}) {
  return (
    <div className="mt-6 grid gap-3 rounded-md border-l-[3px] border-[#f0a32f] bg-amber-50 px-4 py-3 @xl:flex @xl:gap-0 dark:bg-amber-500/10">
      {title ? (
        <div className={cn("min-w-0", aside ? "@xl:w-56 @xl:pr-4" : "")}>
          <p className={brandLabel}>{label}</p>
          <p className="mt-0.5 text-base font-semibold">{title}</p>
          {text ? <div className="text-muted-foreground">{text}</div> : null}
        </div>
      ) : null}
      {aside ? (
        <div
          className={cn(
            "min-w-0 @xl:flex-1",
            title &&
              "@xl:border-l @xl:border-amber-200 @xl:pl-4 dark:@xl:border-amber-500/30",
          )}
        >
          <p className={sheetLabel}>{aside.label}</p>
          <p className="mt-0.5 font-semibold">{aside.title}</p>
          {aside.text ? (
            <p className="text-muted-foreground">{aside.text}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The customer's purchase order, set apart: they match our papers to it. */
export function PoStrip({ po }: { po: PoRef | null | undefined }) {
  if (!po) return null;
  return (
    <dl className="mt-6 flex flex-wrap gap-x-4 gap-y-3 rounded-md border-l-[3px] border-[#f0a32f] bg-amber-50 px-4 py-3 dark:bg-amber-500/10">
      <div className="min-w-0 flex-1 basis-60">
        <dt className={brandLabel}>Purchase Order No</dt>
        <dd className="mt-0.5 font-semibold break-words">{po.number}</dd>
      </div>
      <div className="@xl:w-48 @xl:border-l @xl:border-amber-200 @xl:pl-4 dark:@xl:border-amber-500/30">
        <dt className={sheetLabel}>Purchase Order Date</dt>
        <dd className="mt-0.5 font-semibold">{formatDay(po.date)}</dd>
      </div>
    </dl>
  );
}

/** Signature over a line, with who signed under it. */
export function SignBlock({
  lead,
  signer,
  name,
  lines,
}: {
  lead?: string;
  /** Whose signature image to show, if they've added one. */
  signer?: DocSigner | null;
  name: string;
  lines: (string | null | undefined)[];
}) {
  return (
    <div className="flex w-full max-w-60 flex-col">
      {lead ? <p>{lead}</p> : null}
      <div className="mt-auto flex h-14 items-end pt-2 pb-1">
        {signer?.signatureUrl ? (
          // biome-ignore lint/performance/noImgElement: Cloudinary-trimmed signature
          <img
            src={signer.signatureUrl}
            alt={`${signer.name}'s signature`}
            className="h-11 w-auto max-w-48 object-contain object-left"
          />
        ) : null}
      </div>
      <div className="border-t pt-1.5">
        <p className="font-semibold">{name}</p>
        {lines.map((line) =>
          line ? (
            <p key={line} className="text-muted-foreground">
              {line}
            </p>
          ) : null,
        )}
      </div>
    </div>
  );
}

/** Small heading over notes and terms. */
export function SheetSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-7">
      <h2 className={sheetLabel}>{title}</h2>
      <div className="mt-1.5 leading-relaxed">{children}</div>
    </section>
  );
}

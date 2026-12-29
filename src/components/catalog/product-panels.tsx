// src/components/catalog/product-panels.tsx
// Content of each tab on the product page. Server components, props only.

import {
  ArrowUpRight,
  BookOpen,
  Check,
  FileText,
  MessageSquareText,
  PackageOpen,
  Plug,
  Star,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AddToBasket } from "@/components/cart/add-to-basket";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { whatsappLink } from "@/config/site";
import { buyingFacts } from "@/lib/catalog/buying";
import { formatPrice, plural, stockLabel } from "@/lib/catalog/format";
import { caps } from "@/lib/catalog/naming";
import { keySpecs, overviewBullets } from "@/lib/catalog/specs";
import type { ProductDetail } from "@/lib/catalog/types";
import { getSiteSettings } from "@/lib/settings";
import { Expandable } from "./expandable";
import { SpecTable } from "./spec-table";

type PanelProps = { product: ProductDetail };

/* ------------------------------------------------------------ shared bits */

function PanelHeading({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mb-5">
      <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      {text ? (
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      ) : null}
    </div>
  );
}

/** A friendly, useful empty state: what's missing + how to get it. */
function EmptyPanel({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed p-6 sm:flex-row sm:items-center sm:p-8">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary [&_svg]:size-6">
        {icon}
      </span>
      <div className="flex-1">
        <h3 className="font-semibold text-foreground">{title}</h3>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
          {text}
        </p>
      </div>
      {action}
    </div>
  );
}

async function AskButton({
  message,
  children,
}: {
  message: string;
  children: ReactNode;
}) {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  return (
    <Button
      asChild
      variant="outline"
      className="h-10 shrink-0 rounded-full px-5 hover:border-[#25D366] hover:bg-[#25D366]/10"
    >
      <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
        <WhatsAppIcon className="size-4 text-[#25D366]" />
        {children}
      </a>
    </Button>
  );
}

/* ------------------------------------------------------------ description */

export function DescriptionPanel({ product }: PanelProps) {
  const bullets = overviewBullets(product.features, product.specs, 10);
  const picked = keySpecs(product.specs, 8);
  // Even count so the 2-column phone grid has no empty cell
  const tiles = picked.slice(0, picked.length - (picked.length % 2));
  const facts = (
    [
      ["Brand", product.brand && caps(product.brand.name)],
      ["Model", product.model],
      ["Country of origin", product.countryOfOrigin],
      ["SKU", product.sku],
      ["Category", product.category.name],
      ["Availability", stockLabel[product.stockStatus]],
      [
        "Price",
        product.priceMode === "FIXED" && product.price
          ? formatPrice(product.price)
          : "On request",
      ],
      [
        "Warranty",
        product.warrantyMonths
          ? `${product.warrantyMonths} months`
          : "Manufacturer warranty",
      ],
      ["Payment", "Cash on delivery"],
    ] as [string, ReactNode][]
  ).filter(([, value]) => value);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] xl:gap-14">
      <div className="min-w-0">
        <PanelHeading
          title={`About the ${product.name}`}
          text={product.summary ?? undefined}
        />

        {bullets.length ? (
          <ul className="grid gap-x-8 gap-y-2.5 text-[15px] md:grid-cols-2">
            {bullets.map((b) => (
              <li key={b} className="flex gap-2.5 leading-snug">
                <Check
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="text-foreground/90">{b}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {product.description ? (
          <div className="mt-8 max-w-3xl space-y-4 leading-relaxed text-pretty text-muted-foreground">
            {product.description.split(/\n{2,}/).map((para) => (
              <p key={para.slice(0, 40)}>{para}</p>
            ))}
          </div>
        ) : null}

        {tiles.length ? (
          <div className="mt-10">
            <h3 className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              Key specifications
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4">
              {tiles.map((s) => (
                <div key={s.label} className="bg-background p-4">
                  <dt className="line-clamp-1 text-xs text-muted-foreground">
                    {s.label}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {s.value}
                  </dd>
                </div>
              ))}
              {/* keep the grid edge clean when the count isn't a multiple of 4 */}
              {Array.from({ length: (4 - (tiles.length % 4)) % 4 }, (_, i) => (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: static fillers
                  key={i}
                  className="hidden bg-background sm:block"
                />
              ))}
            </dl>
            <a
              href="#tech-specs"
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              See all technical specifications
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        ) : null}
      </div>

      <aside className="space-y-4">
        <div className="rounded-2xl border bg-muted/30 p-5">
          <h3 className="font-heading font-semibold">Quick facts</h3>
          <dl className="mt-3 divide-y text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium text-foreground">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <HelpCard productName={product.name} />
      </aside>
    </div>
  );
}

async function HelpCard({ productName }: { productName: string }) {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  return (
    <div className="dark relative overflow-hidden rounded-2xl bg-background p-5 text-foreground">
      <div
        aria-hidden="true"
        className="absolute -top-16 -right-16 size-44 rounded-full bg-primary/30 blur-2xl"
      />
      <h3 className="relative font-heading font-semibold">
        Not sure it fits your job?
      </h3>
      <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">
        Our engineers can confirm ranges, accessories and calibration needs
        before you order.
      </p>
      <a
        href={whatsappUrl(
          `Hello SIRC, I have a question about: ${productName}`,
        )}
        target="_blank"
        rel="noopener noreferrer"
        className="relative mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        Talk to an engineer
        <ArrowUpRight className="size-4" aria-hidden="true" />
      </a>
    </div>
  );
}

/* ------------------------------------------------------------ accessories */

export async function AccessoriesPanel({ product }: PanelProps) {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  if (!product.accessories.length) {
    return (
      <EmptyPanel
        icon={<Plug />}
        title="Accessories on request"
        text={`Need test leads, probes, clips or a carrying case for the ${product.name}? Tell us what you use it for and we'll recommend compatible accessories.`}
        action={
          <AskButton
            message={`Hello SIRC, which accessories fit the ${product.name}?`}
          >
            Ask about accessories
          </AskButton>
        }
      />
    );
  }

  return (
    <div>
      <PanelHeading
        title="Optional accessories"
        text="Compatible add-ons, sold separately. Ask for a combined quotation."
      />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {product.accessories.map((name) => (
          <li
            key={name}
            className="group flex items-center gap-3 rounded-xl border bg-card p-3 pr-4 transition-colors hover:border-primary/30"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
              <Plug className="size-4.5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-sm leading-snug font-medium text-foreground">
              {name}
            </span>
            <a
              href={whatsappUrl(
                `Hello SIRC, please quote the accessory "${name}" for the ${product.name}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              Get price
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------- in the box */

export function InTheBoxPanel({ product }: PanelProps) {
  if (!product.includes.length) {
    return (
      <EmptyPanel
        icon={<PackageOpen />}
        title="Package contents confirmed with your quotation"
        text="Standard contents vary by kit and configuration. We list exactly what's included in every written quotation."
        action={
          <AskButton
            message={`Hello SIRC, what is included with the ${product.name}?`}
          >
            Ask what's included
          </AskButton>
        }
      />
    );
  }

  return (
    <div>
      <PanelHeading
        title="What's in the box"
        text={`${plural(product.includes.length, "item")} in the standard package.`}
      />
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {product.includes.map((item, i) => (
          <li
            key={item}
            className="flex items-center gap-3 rounded-xl border bg-card p-3 pr-4"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 font-heading text-sm font-semibold text-primary tabular-nums">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="text-sm leading-snug font-medium text-foreground">
              {item}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------------------------------------------------------------- manuals */

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

export async function ManualsPanel({ product }: PanelProps) {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  if (!product.documents.length) {
    return (
      <EmptyPanel
        icon={<BookOpen />}
        title="Datasheet & manual on request"
        text={`We'll send the latest datasheet, user manual and calibration information for the ${product.name} by email or WhatsApp.`}
        action={
          <AskButton
            message={`Hello SIRC, please send the datasheet and manual for the ${product.name}.`}
          >
            Request documents
          </AskButton>
        }
      />
    );
  }

  const pending = product.documents.filter((doc) => !doc.url).length;
  const intro =
    pending === 0
      ? "Opens the manufacturer's PDF in a new tab."
      : pending === product.documents.length
        ? "Tap Request and we'll send the document by WhatsApp or email."
        : "Download what's linked; we send the others by WhatsApp or email on request.";
  return (
    <div>
      <PanelHeading title="Manuals & guides" text={intro} />
      <ul className="grid gap-3 md:grid-cols-2">
        {product.documents.map((doc) => (
          <li key={`${doc.title}-${doc.url}`}>
            {doc.url ? (
              <a
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40"
              >
                <DocIcon />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-foreground first-letter:uppercase group-hover:text-primary">
                    {doc.title}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {hostOf(doc.url)}
                  </span>
                </span>
                <ArrowUpRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <a
                href={whatsappUrl(
                  `Hello SIRC, please send the ${doc.title} (${product.name}).`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-4 rounded-xl border border-dashed bg-card p-4 transition-colors hover:border-[#25D366]/60"
              >
                <DocIcon muted />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-foreground first-letter:uppercase">
                    {doc.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Available on request
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium text-foreground transition-colors group-hover:border-[#25D366] group-hover:bg-[#25D366]/10">
                  <WhatsAppIcon className="size-3.5 text-[#25D366]" />
                  Request
                </span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DocIcon({ muted = false }: { muted?: boolean }) {
  return (
    <span
      className={
        muted
          ? "relative grid size-12 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
          : "relative grid size-12 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"
      }
    >
      <FileText className="size-5" aria-hidden="true" />
      <span
        className={
          muted
            ? "absolute -bottom-1.5 rounded bg-muted-foreground px-1 text-[9px] font-bold text-background"
            : "absolute -bottom-1.5 rounded bg-primary px-1 text-[9px] font-bold text-primary-foreground"
        }
      >
        PDF
      </span>
    </span>
  );
}

/* -------------------------------------------------------------- tech specs */

export function TechSpecsPanel({ product }: PanelProps) {
  if (!product.specs.length) {
    return (
      <EmptyPanel
        icon={<FileText />}
        title="Full specifications on request"
        text="The complete technical specification is available with the datasheet. Ask and we'll send it."
        action={
          <AskButton
            message={`Hello SIRC, please send the full specifications for the ${product.name}.`}
          >
            Request specifications
          </AskButton>
        }
      />
    );
  }

  return (
    <div>
      <PanelHeading
        title="Technical specifications"
        text="Manufacturer specifications. Confirm critical values with our engineers before ordering."
      />
      <Expandable
        collapsed={product.specs.length > 24}
        moreLabel="Show all specifications"
        lessLabel="Show fewer specifications"
      >
        <SpecTable specs={product.specs} />
      </Expandable>
    </div>
  );
}

/* ----------------------------------------------------------------- reviews */

export function ReviewsPanel({ product }: PanelProps) {
  return (
    <div className="grid gap-6 md:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="rounded-2xl border bg-muted/30 p-6">
        <p className="font-heading text-4xl font-semibold text-foreground">–</p>
        <div
          className="mt-2 flex gap-0.5 text-muted-foreground/40"
          aria-hidden="true"
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} className="size-5" />
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">No ratings yet</p>
        <div className="mt-5 space-y-1.5">
          {[5, 4, 3, 2, 1].map((n) => (
            <div
              key={n}
              className="flex items-center gap-2 text-xs text-muted-foreground"
            >
              <span className="w-3 tabular-nums">{n}</span>
              <Star className="size-3" aria-hidden="true" />
              <span className="h-1.5 flex-1 rounded-full bg-muted" />
              <span className="w-6 text-right tabular-nums">0</span>
            </div>
          ))}
        </div>
      </div>

      <EmptyPanel
        icon={<MessageSquareText />}
        title="Be the first to review this instrument"
        text={`Bought the ${product.name} from SIRC? Tell other engineers how it performed on the job.`}
        action={
          <AskButton
            message={`Hello SIRC, I'd like to review the ${product.name}: `}
          >
            Share your review
          </AskButton>
        }
      />
    </div>
  );
}

/* ----------------------------------------------------- tab-bar mini CTA */

export function TabBarCta({ product }: PanelProps) {
  const { price, buyable, quoteHref, item } = buyingFacts(product);
  return (
    <>
      <div className="min-w-0 max-w-56 leading-tight xl:text-right">
        <p className="truncate text-xs text-muted-foreground">{product.name}</p>
        <p className="text-sm font-semibold text-foreground tabular-nums">
          {price ? formatPrice(price) : "Price on request"}
        </p>
      </div>
      {buyable ? (
        <AddToBasket item={item} />
      ) : (
        <Button asChild size="sm" className="h-9 rounded-full px-4">
          <Link href={quoteHref} prefetch={false}>
            Request a quote
          </Link>
        </Button>
      )}
    </>
  );
}

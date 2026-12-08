// src/components/home/hero-slider.tsx
// Home-page hero: one product group per slide (e.g. "Digital Multimeters") with a group
// photo, price card, highlight tiles and the models it covers.
"use client";

import Autoplay from "embla-carousel-autoplay";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, MessageCircle, Package } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { useSiteSettings } from "@/components/site-settings";
import { whatsappLink } from "@/config/site";
import { formatPrice } from "@/lib/catalog/format";
import type { HeroSlide } from "@/lib/catalog/hero";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";
import { SpecIcon } from "./spec-icon";

/** Models the box holds: 3 rows of 2 beside the highlight tiles, 3 rows of 4 without them. */
const MODELS_NARROW = 6;
const MODELS_WIDE = 12;

export function HeroSlider({
  slides,
  counter,
}: {
  slides: HeroSlide[];
  /** Back-office preview of one slide: the number it has on the home page. */
  counter?: { index: number; total: number };
}) {
  const { contact } = useSiteSettings();
  const [emblaRef, embla] = useEmblaCarousel(
    { loop: slides.length > 2, align: "center" },
    [
      Autoplay({
        delay: 6000,
        stopOnInteraction: false,
        stopOnMouseEnter: true,
      }),
    ],
  );
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => setIndex(embla.selectedScrollSnap());
    onSelect();
    embla.on("select", onSelect).on("reInit", onSelect);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      embla.plugins().autoplay?.stop();
    }
    return () => {
      embla.off("select", onSelect).off("reInit", onSelect);
    };
  }, [embla]);

  const s = slides[index] ?? slides[0];
  const hasHighlights = s.highlights.length > 0;
  const capacity = hasHighlights ? MODELS_NARROW : MODELS_WIDE;
  // A full box keeps its last spot for "+N more"
  const shown =
    s.models.length > capacity ? s.models.slice(0, capacity - 1) : s.models;
  const more = s.models.length - shown.length;
  const hasPrice = s.priceMin !== null;
  const isRange =
    s.priceMin !== null && s.priceMax !== null && s.priceMax > s.priceMin;
  const singleProduct = s.href.startsWith("/product/");

  const enquiry = whatsappLink(
    contact.whatsapp,
    `Hello SIRC, I'm interested in your ${s.title}${
      s.models.length
        ? ` (${s.models
            .slice(0, 6)
            .map((m) => m.label)
            .join(", ")}${s.models.length > 6 ? ", …" : ""})`
        : ""
    }. Please share prices and availability.`,
  );

  /** Wraps the photo in the slide's link when it has one. */
  const linked = (href: string, focusable: boolean, children: ReactNode) =>
    href ? (
      <Link
        href={href}
        tabIndex={focusable ? 0 : -1}
        className="relative mx-auto block h-[200px] w-[300px] sm:h-[280px] sm:w-[420px] lg:h-[320px] lg:w-[480px]"
      >
        {children}
      </Link>
    ) : (
      <div className="relative mx-auto h-[200px] w-[300px] sm:h-[280px] sm:w-[420px] lg:h-[320px] lg:w-[480px]">
        {children}
      </div>
    );

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured product ranges"
      className="hero-root relative overflow-hidden bg-gradient-to-b from-muted/60 to-background"
    >
      <div className="mx-auto max-w-7xl px-4 pt-5 pb-6 md:pt-8">
        {/* ── Top: title + counter ────────────────────────── */}
        <div
          key={`head-${s.id}`}
          className="hero-in flex items-start justify-between gap-6"
        >
          <div className="min-w-0">
            <h2 className="line-clamp-1 text-2xl font-bold tracking-tight md:text-4xl">
              {s.title}
            </h2>
            <p className="mt-1.5 line-clamp-2 h-10 max-w-2xl text-sm text-muted-foreground">
              {s.text}
            </p>
          </div>
          <div className="hidden shrink-0 text-right md:block">
            <p className="text-3xl font-bold tabular-nums">
              {String((counter?.index ?? index) + 1).padStart(2, "0")}
              <span className="text-lg text-muted-foreground">
                {" "}
                / {String(counter?.total ?? slides.length).padStart(2, "0")}
              </span>
            </p>
            {s.href ? (
              <Link
                href={s.href}
                className="text-sm text-muted-foreground hover:text-primary"
              >
                {singleProduct ? "View full details →" : "View all models →"}
              </Link>
            ) : null}
          </div>
        </div>

        {/* ── Middle: the group photo, sliding in and out ─── */}
        <div ref={emblaRef} className="mt-2 overflow-hidden">
          <div className="flex">
            {slides.map((slide, i) => (
              // biome-ignore lint/a11y/useSemanticElements: WAI-ARIA carousel slide pattern; a fieldset would be wrong here
              <div
                key={slide.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${slides.length}`}
                aria-hidden={i !== index}
                className="min-w-0 flex-[0_0_100%]"
              >
                {/* Fixed 3:2 box: 300×200, 420×280, 480×320. Upload images at 1200×800. */}
                {linked(
                  slide.href,
                  i === index,
                  <>
                    {/* Soft glow behind the products */}
                    <span
                      aria-hidden
                      className="absolute inset-x-[18%] top-[8%] bottom-[18%] rounded-full bg-primary/10 blur-3xl"
                    />
                    {/* Floor the products stand on */}
                    <span
                      aria-hidden
                      className="absolute inset-x-[6%] -bottom-1 h-12 rounded-[50%] border border-foreground/10 bg-gradient-to-b from-foreground/[0.06] to-transparent"
                    />
                    {slide.image ? (
                      <Image
                        src={slide.image}
                        alt={slide.title}
                        fill
                        priority={i === 0}
                        sizes="(min-width: 1024px) 480px, (min-width: 640px) 420px, 300px"
                        // Uploads are resized by Cloudinary; files in public/hero by Next; other links as-is
                        {...(isCloudinaryUrl(slide.image)
                          ? { loader: cloudinaryLoader }
                          : slide.image.startsWith("/")
                            ? {}
                            : { unoptimized: true })}
                        className="object-contain drop-shadow-[0_25px_20px_rgba(0,0,0,0.2)]"
                      />
                    ) : null}
                  </>,
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Arrows + progress */}
        <div className="relative z-10 -mt-5 flex flex-col items-center gap-2">
          <div className="flex gap-1 rounded-full bg-background p-1 shadow-sm ring-1 ring-border">
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => embla?.scrollPrev()}
              className="grid size-9 place-items-center rounded-full hover:bg-muted"
            >
              <ArrowLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => embla?.scrollNext()}
              className="grid size-9 place-items-center rounded-full hover:bg-muted"
            >
              <ArrowRight className="size-4" />
            </button>
          </div>
          <div className="h-0.5 w-24 overflow-hidden rounded-full bg-border">
            <span
              key={`bar-${index}`}
              className="hero-progress block h-full bg-primary"
            />
          </div>
        </div>

        {/* ── Bottom: price · highlights · models ───────────
            Fixed height on desktop, so slides never change the page's height. */}
        <div
          key={`cards-${s.id}`}
          className={cn(
            "hero-in mt-4 grid gap-3 lg:h-[200px]",
            hasHighlights
              ? "lg:grid-cols-[1fr_2fr_1.15fr]"
              : "lg:grid-cols-[1fr_2fr]",
          )}
        >
          {/* Price card */}
          <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card p-4 shadow-sm">
            <p className="line-clamp-2 text-sm leading-5 text-muted-foreground lg:h-10">
              {s.tagline}
            </p>
            <div className="mt-auto">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {!hasPrice
                  ? "Price"
                  : isRange
                    ? "Price range"
                    : "Starting from"}
              </p>
              <p className="truncate text-2xl font-bold tabular-nums">
                {hasPrice ? formatPrice(s.priceMin as number) : "On request"}
              </p>
              <p className="h-5 truncate text-sm text-muted-foreground tabular-nums">
                {isRange ? (
                  <>
                    to{" "}
                    <span className="font-semibold text-foreground/80">
                      {formatPrice(s.priceMax as number)}
                    </span>
                  </>
                ) : hasPrice ? (
                  "Price varies by model"
                ) : (
                  "Tell us what you need"
                )}
              </p>
            </div>
            <a
              href={enquiry}
              target="_blank"
              rel="noopener"
              className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-foreground px-6 py-2.5 text-sm font-medium text-background transition hover:bg-primary"
            >
              <MessageCircle className="size-4" />{" "}
              {hasPrice ? "Buy Now" : "Get a quote"}
            </a>
          </div>

          {/* Highlight tiles */}
          {hasHighlights ? (
            <ul className="grid min-h-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:h-full lg:grid-rows-2">
              {s.highlights.map((spec) => (
                <li
                  key={spec.label}
                  className="flex min-h-0 flex-col items-center justify-center rounded-2xl border bg-card px-2 py-3 text-center shadow-sm"
                >
                  <SpecIcon
                    label={spec.label}
                    className="size-5 text-muted-foreground"
                  />
                  <p
                    className="mt-1.5 line-clamp-1 text-sm font-semibold"
                    title={spec.value}
                  >
                    {spec.value}
                  </p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">
                    {spec.label}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}

          {/* Models */}
          <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card p-3.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {s.models.length === 1 ? "Model" : "Models"}
              </p>
              {s.models.length > 1 ? (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-nums">
                  {s.models.length} available
                </span>
              ) : null}
            </div>
            {s.models.length === 1 ? (
              <FeaturedModel model={s.models[0]} />
            ) : s.models.length ? (
              <ul
                className={cn(
                  "mt-3 grid auto-rows-min gap-1.5",
                  hasHighlights
                    ? "grid-cols-2"
                    : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4",
                )}
              >
                {shown.map((m) => (
                  <li key={m.slug} className="min-w-0">
                    <Link
                      href={`/product/${m.slug}`}
                      title={m.name}
                      className="group flex items-center gap-2.5 rounded-xl border border-border/70 bg-background p-1 pr-2 transition-[border-color,box-shadow,transform] hover:-translate-y-px hover:border-primary/40 hover:shadow-md"
                    >
                      <ModelThumb src={m.image} className="size-7 rounded-md" />
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-[13px] font-semibold transition-colors group-hover:text-primary">
                          {m.label}
                        </span>
                        {m.brand ? (
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {m.brand}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
                {more > 0 ? (
                  <li className="min-w-0">
                    <MoreModels
                      href={s.href}
                      count={more}
                      images={s.models
                        .slice(shown.length)
                        .map((m) => m.image)
                        .filter((src): src is string => Boolean(src))
                        .slice(0, 3)}
                    />
                  </li>
                ) : null}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Ask us which models we can supply for your work.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Uploads are resized by Cloudinary; files in public/ by Next; other links as-is. */
const imageSource = (src: string) =>
  isCloudinaryUrl(src)
    ? { loader: cloudinaryLoader }
    : src.startsWith("/")
      ? {}
      : { unoptimized: true };

/** A model's product photo on white; an icon until (or unless) it loads. */
function ModelThumb({
  src,
  className,
}: {
  src: string | null;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-white ring-1 ring-border/70",
        className,
      )}
    >
      <Package
        aria-hidden="true"
        strokeWidth={1.5}
        className={cn(
          "size-1/2 text-muted-foreground/40 transition-opacity",
          loaded && "opacity-0",
        )}
      />
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes="80px"
          {...imageSource(src)}
          // Also fires for photos that finished (or failed) before hydration
          onLoad={(e) => setLoaded(e.currentTarget.naturalWidth > 0)}
          onError={() => setLoaded(false)}
          className={cn(
            "object-contain p-0.5 transition-opacity duration-300",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
    </span>
  );
}

/** A slide with one model: a larger card for it. */
function FeaturedModel({ model }: { model: HeroSlide["models"][number] }) {
  return (
    <Link
      href={`/product/${model.slug}`}
      className="group mt-3 flex min-h-0 flex-1 items-center gap-4 rounded-xl border border-border/70 bg-linear-to-br from-muted/50 to-background p-3 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
    >
      <ModelThumb src={model.image} className="size-20 rounded-xl" />
      <span className="min-w-0">
        {model.brand ? (
          <span className="block text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {model.brand}
          </span>
        ) : null}
        <span className="block truncate text-lg font-bold leading-tight transition-colors group-hover:text-primary">
          {model.label}
        </span>
        <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
          {model.name}
        </span>
        <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary">
          View details
          <ArrowRight
            className="size-3.5 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </span>
    </Link>
  );
}

/** The box's last spot when it's full: photos of the next few models and a count. */
function MoreModels({
  href,
  count,
  images,
}: {
  href: string;
  count: number;
  images: string[];
}) {
  const body = (
    <>
      {images.length ? (
        <span className="flex shrink-0 -space-x-2.5">
          {images.map((src) => (
            <ModelThumb
              key={src}
              src={src}
              className="size-6 rounded-full ring-2 ring-card"
            />
          ))}
        </span>
      ) : null}
      <span className="min-w-0 truncate text-[13px] font-semibold">
        +{count} more
      </span>
    </>
  );
  const box =
    "flex h-full min-h-9 items-center gap-2 rounded-xl border border-dashed bg-muted/30 px-2.5 text-muted-foreground";
  return href ? (
    <Link
      href={href}
      aria-label={`${count} more model${count === 1 ? "" : "s"}`}
      className={cn(
        box,
        "transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary",
      )}
    >
      {body}
    </Link>
  ) : (
    <span className={box}>{body}</span>
  );
}

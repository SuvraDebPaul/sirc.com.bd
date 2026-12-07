// src/components/home/hero-slider.tsx
"use client";

import Autoplay from "embla-carousel-autoplay";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, BadgeCheck, MessageCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSiteSettings } from "@/components/site-settings";
import { whatsappLink } from "@/config/site";
import { formatPrice, formatPriceRange } from "@/lib/catalog/format";
import type { HeroSlide } from "@/lib/catalog/hero";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { SpecIcon } from "./spec-icon";

const SHOW_INCLUDES = 4;

export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const { contact } = useSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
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
  // One row fewer when the calibration line is shown, so the card height never changes.
  const showIncludes = s.calibrationIncluded
    ? SHOW_INCLUDES - 1
    : SHOW_INCLUDES;
  const extra = s.includes.length - showIncludes;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured products"
      className="hero-root relative overflow-hidden bg-gradient-to-b from-muted/60 to-background"
    >
      <div className="mx-auto max-w-7xl px-4 pt-5 pb-6 md:pt-8">
        {/* ── Top: name + counter ─────────────────────────── */}
        <div
          key={`head-${s.slug}`}
          className="hero-in flex items-start justify-between gap-6"
        >
          <div className="min-w-0">
            <h2 className="line-clamp-1 text-2xl font-bold tracking-tight md:text-4xl">
              {s.brand && <span className="text-primary">{s.brand} </span>}
              <span className="text-foreground">
                {s.name.replace(new RegExp(`^${s.brand}\\s*`, "i"), "")}
              </span>
            </h2>
            {
              <p className="mt-1.5 line-clamp-2 h-10 max-w-xl text-sm text-muted-foreground">
                {s.summary ?? s.tagline}
              </p>
            }
          </div>
          <div className="hidden shrink-0 text-right md:block">
            <p className="text-3xl font-bold tabular-nums">
              {String(index + 1).padStart(2, "0")}
              <span className="text-lg text-muted-foreground">
                {" "}
                / {String(slides.length).padStart(2, "0")}
              </span>
            </p>
            <Link
              href={`/product/${s.slug}`}
              className="text-sm text-muted-foreground hover:text-primary"
            >
              View full details →
            </Link>
          </div>
        </div>

        {/* ── Middle: one product at a time, sliding in and out ── */}
        <div ref={emblaRef} className="mt-2 overflow-hidden">
          <div className="flex">
            {slides.map((slide, i) => (
              // biome-ignore lint/a11y/useSemanticElements: WAI-ARIA carousel slide pattern; a fieldset would be wrong here
              <div
                key={slide.slug}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${slides.length}`}
                aria-hidden={i !== index}
                className="min-w-0 flex-[0_0_100%]"
              >
                <Link
                  href={`/product/${slide.slug}`}
                  tabIndex={i === index ? 0 : -1}
                  // Fixed 3:2 box: 300×200, 420×280, 480×320. Upload images at 1200×800.
                  className="relative mx-auto block h-[200px] w-[300px] sm:h-[280px] sm:w-[420px] lg:h-[320px] lg:w-[480px]"
                >
                  {/* Soft glow behind the product */}
                  <span
                    aria-hidden
                    className="absolute inset-x-[18%] top-[8%] bottom-[18%] rounded-full bg-primary/10 blur-3xl"
                  />
                  {/* Floor the product stands on */}
                  <span
                    aria-hidden
                    className="absolute inset-x-[6%] -bottom-1 h-12 rounded-[50%] border border-foreground/10 bg-gradient-to-b from-foreground/[0.06] to-transparent"
                  />
                  <Image
                    src={slide.image}
                    alt={slide.name}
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
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Arrows + progress */}
        <div className="relative z-10 -mt-5 flex flex-col items-center gap-2">
          <div className="flex gap-1 rounded-full bg-background p-1 shadow-sm ring-1 ring-border">
            <button
              type="button"
              aria-label="Previous product"
              onClick={() => embla?.scrollPrev()}
              className="grid size-9 place-items-center rounded-full hover:bg-muted"
            >
              <ArrowLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Next product"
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

        {/* ── Bottom: price · specs · ships with ──────────── */}
        <div
          key={`cards-${s.slug}`}
          className="hero-in mt-4 grid gap-3 lg:h-[188px] lg:grid-cols-[1fr_2fr_1.1fr]"
        >
          {/* Price card */}
          <div className="flex flex-col justify-between rounded-2xl border bg-card p-4 shadow-sm">
            <p className="text-sm text-muted-foreground">{s.tagline}</p>
            <div className="mt-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {s.priceMax && s.priceMax > s.priceMin
                  ? "Price range"
                  : "Price"}
              </p>
              {/* Min and "– max" never split, so a narrow card breaks cleanly before the dash */}
              <p className="text-xl font-bold tabular-nums xl:text-2xl">
                <span className="whitespace-nowrap">
                  {formatPrice(s.priceMin)}
                </span>
                {s.priceMax && s.priceMax > s.priceMin && (
                  <>
                    {" "}
                    <span className="whitespace-nowrap">
                      <span className="font-medium text-muted-foreground">
                        –
                      </span>{" "}
                      {formatPrice(s.priceMax)}
                    </span>
                  </>
                )}
              </p>
            </div>
            <a
              href={whatsappUrl(
                `Hello SIRC, I want to buy the ${s.name} (${formatPriceRange(s.priceMin, s.priceMax)}). Please confirm the price for my requirement.`,
              )}
              target="_blank"
              rel="noopener"
              className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-foreground px-6 py-2.5 text-sm font-medium text-background transition hover:bg-primary"
            >
              <MessageCircle className="size-4" /> Buy Now
            </a>
          </div>

          {/* Spec tiles */}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:h-full lg:grid-rows-2">
            {s.specs.map((spec) => (
              <li
                key={spec.label}
                className="flex flex-col items-center justify-center rounded-2xl border bg-card px-2 py-3 text-center shadow-sm"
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

          {/* Ships with */}
          <div className="overflow-hidden rounded-2xl border bg-card p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Ships with
            </p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {s.includes.slice(0, showIncludes).map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="line-clamp-1">{item}</span>
                </li>
              ))}
              {extra > 0 && (
                <li>
                  <Link
                    href={`/product/${s.slug}#in-the-box`}
                    className="text-xs text-muted-foreground hover:text-primary"
                  >
                    +{extra} more
                  </Link>
                </li>
              )}
            </ul>
            {s.includes.length === 0 && (
              <p className="mt-3 text-sm text-muted-foreground">
                Standard manufacturer package. Ask us for the full list.
              </p>
            )}
            {s.calibrationIncluded && (
              <p className="mt-3 pt-1 flex items-center gap-1.5 border-t text-sm font-medium text-emerald-600">
                <BadgeCheck className="size-4" /> Calibration Certificate
                Included
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

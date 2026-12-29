// src/components/home/hero-slider.tsx
// Home-page hero: one product range per slide (e.g. "Digital Multimeters"). A stage with the
// title, price card and a line-up of the range, a strip with every range's name and size,
// and below it the range's figures and related models. Sizes follow the slider's own width (container
// queries), so the back-office preview matches the home page. Heights are fixed: changing
// slides never moves the page.
"use client";

import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, Package, Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { pictureGround } from "@/components/catalog/showcase-picture";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Container } from "@/components/layout/container";
import { useSiteSettings } from "@/components/providers/site-settings";
import { whatsappLink } from "@/config/site";
import { formatPrice } from "@/lib/catalog/format";
import type { HeroSlide } from "@/lib/catalog/hero";
import { MODELS_NARROW, modelSlots } from "@/lib/catalog/hero-slots";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";
import { SpecIcon } from "./spec-icon";

/** Names that fit side by side under the photo; with more, the row scrolls. */
const NAMES_IN_VIEW = 9;

/** Tiles in a swipeable row on phones, and in equal columns that fill the box on desktop. */
const tileRow =
  "grid min-h-0 snap-x auto-cols-[minmax(11.25rem,30%)] grid-flow-col gap-2 overflow-x-auto [scrollbar-width:none] @5xl:auto-cols-auto @5xl:grid-flow-row @5xl:grid-cols-[repeat(var(--cols),minmax(0,1fr))] @5xl:overflow-visible";
const columns = (count: number, rows: number) =>
  ({ "--cols": Math.ceil(count / rows) }) as CSSProperties;

export function HeroSlider({
  slides,
  counter,
}: {
  slides: HeroSlide[];
  /** Back-office preview of one slide: the number it has on the home page. */
  counter?: { index: number; total: number };
}) {
  const { contact } = useSiteSettings();
  const [emblaRef, embla] = useEmblaCarousel({
    loop: slides.length > 2,
    align: "center",
  });
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // The first slide is there at once; only later ones fade in
  const [moved, setMoved] = useState(false);
  const names = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => {
      setIndex(embla.selectedScrollSnap());
      setMoved(true);
    };
    embla.on("select", onSelect);
    return () => {
      embla.off("select", onSelect);
    };
  }, [embla]);

  // Keeps the current name in the middle of a row that scrolls, without moving the page
  useEffect(() => {
    const row = names.current;
    const name = row?.children[index];
    if (row && name instanceof HTMLElement)
      row.scrollLeft =
        name.offsetLeft - (row.clientWidth - name.offsetWidth) / 2;
  }, [index]);

  const next = () =>
    embla?.canScrollNext() ? embla.scrollNext() : embla?.scrollTo(0);
  const previous = () =>
    embla?.canScrollPrev()
      ? embla.scrollPrev()
      : embla?.scrollTo(slides.length - 1);

  const s = slides[index] ?? slides[0];
  const several = slides.length > 1;
  const number = (counter?.index ?? index) + 1;
  const total = counter?.total ?? slides.length;

  const hasHighlights = s.highlights.length > 0;
  const hasModels = s.models.length > 0;
  const both = hasHighlights && hasModels;
  const singleProduct = s.href.startsWith("/product/");
  const slots = modelSlots({
    models: s.models.length,
    total: s.total,
    href: s.href,
    highlights: s.highlights.length,
  });
  const { capacity, hasRest } = slots;
  const shown = s.models.slice(0, slots.shown);
  const modelTiles = shown.length + (hasRest ? 1 : 0);
  const modelRows = modelTiles > capacity / 2 ? 2 : 1;
  // Narrow desktops hold three columns: the sixth and seventh models wait for more width
  const threeColumns = both && modelTiles === MODELS_NARROW;
  const highlightRows = s.highlights.length > 3 ? 2 : 1;

  const hasPrice = s.priceMin !== null;
  const isRange =
    s.priceMin !== null && s.priceMax !== null && s.priceMax > s.priceMin;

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

  /** Fade-in for the parts that change with the slide, one after the other. */
  const enter = (step: number) =>
    moved
      ? {
          className: "hero-in",
          style: { animationDelay: `${step * 70}ms` },
        }
      : { className: "" };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured product ranges"
      data-paused={paused || undefined}
      className="hero-root @container bg-linear-to-b from-muted/60 to-background"
    >
      <Container className="pt-4 pb-6 @5xl:pt-6 @5xl:pb-8">
        {/* ── Stage ───────────────────────────────────────── */}
        <div
          className={cn(
            "relative overflow-hidden rounded-3xl border border-primary/10",
            pictureGround,
          )}
        >
          <div className="grid @5xl:h-[27rem] @5xl:grid-cols-[minmax(0,10fr)_minmax(0,14fr)] @5xl:grid-rows-[1fr_auto_auto_auto_1fr]">
            {/* Title */}
            <div
              key={`head-${s.id}`}
              className="h-[12.75rem] px-5 pt-6 @2xl:h-auto @5xl:row-start-2 @5xl:pt-0 @5xl:pr-0 @5xl:pl-8 @6xl:pl-12"
            >
              <div {...enter(0)}>
                <p className="flex h-5 items-center gap-2.5 text-xs font-semibold text-primary @5xl:text-sm">
                  <span
                    aria-hidden="true"
                    className="h-0.5 w-6 shrink-0 rounded-full bg-amber-500"
                  />
                  <span className="truncate">{s.tagline}</span>
                </p>
              </div>
              <div {...enter(1)}>
                <h2
                  className={cn(
                    "mt-2 line-clamp-2 font-heading text-[1.65rem] leading-[1.15] font-bold tracking-tight text-balance text-foreground @5xl:mt-3 @5xl:line-clamp-3 @5xl:leading-[1.08]",
                    s.title.length > 36
                      ? "@5xl:text-[2rem] @6xl:text-[2.35rem]"
                      : "@5xl:text-[2.15rem] @6xl:text-[2.75rem]",
                  )}
                >
                  {s.title}
                </h2>
              </div>
              <div {...enter(2)}>
                <p className="mt-2 line-clamp-4 text-sm leading-5 text-foreground/65 @2xl:line-clamp-2 @2xl:h-10 @5xl:mt-4 @5xl:line-clamp-5 @5xl:h-auto @6xl:line-clamp-4 @5xl:max-w-md @5xl:text-[15px] @5xl:leading-6">
                  {s.text}
                </p>
              </div>
            </div>

            {/* Photo, sliding in and out in front of the dial */}
            <div className="relative mt-1 h-52 @2xl:mt-3 @2xl:h-72 @5xl:col-start-2 @5xl:row-span-5 @5xl:row-start-1 @5xl:mt-0 @5xl:h-full">
              <Dial value={number / total} />
              <div
                ref={emblaRef}
                className="hero-photos absolute inset-0 overflow-hidden"
              >
                <div className="flex h-full">
                  {slides.map((slide, i) => (
                    // biome-ignore lint/a11y/useSemanticElements: WAI-ARIA carousel slide pattern; a fieldset would be wrong here
                    <div
                      key={slide.id}
                      role="group"
                      aria-roledescription="slide"
                      aria-label={`${i + 1} of ${slides.length}`}
                      aria-hidden={i !== index}
                      className={cn(
                        "h-full min-w-0 flex-[0_0_100%] transition-[opacity,scale] duration-700 ease-out motion-reduce:transition-none",
                        i === index ? "scale-100" : "scale-90 opacity-0",
                      )}
                    >
                      <PhotoLink href={slide.href} focusable={i === index}>
                        {slide.image ? (
                          <Image
                            src={slide.image}
                            alt={slide.title}
                            fill
                            preload={i === 0}
                            sizes="(min-width: 1024px) 700px, (min-width: 640px) 600px, 94vw"
                            {...imageSource(slide.image)}
                            className="object-contain object-bottom drop-shadow-[0_18px_16px_rgb(70_25_20/0.22)]"
                          />
                        ) : null}
                      </PhotoLink>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Price card */}
            <div
              key={`price-${s.id}`}
              className="px-5 pt-4 @5xl:row-start-3 @5xl:pt-6 @5xl:pr-0 @5xl:pl-8 @6xl:pl-12"
            >
              <div {...enter(3)}>
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/85 p-4 shadow-sm ring-1 ring-primary/10 @5xl:max-w-md @5xl:px-5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">
                      {!hasPrice
                        ? "Price"
                        : isRange
                          ? "Price range"
                          : "Starting from"}
                    </p>
                    <p className="truncate font-heading text-xl leading-8 font-bold tabular-nums @max-[22.5rem]:text-base @md:text-2xl @5xl:text-xl @6xl:text-[1.75rem]">
                      {hasPrice
                        ? formatPrice(s.priceMin as number)
                        : "On request"}
                    </p>
                    <p className="h-5 truncate text-xs leading-5 text-muted-foreground tabular-nums">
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
                    className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-foreground @5xl:px-6"
                  >
                    <WhatsAppIcon
                      className="size-4 @max-[22.5rem]:hidden"
                      aria-hidden="true"
                    />
                    {hasPrice ? "Buy Now" : "Get a quote"}
                  </a>
                </div>
              </div>
            </div>

            {/* The range's page, and the slider's controls (never re-mounted: they keep focus) */}
            <div className="flex items-center gap-3 px-5 pt-3 pb-4 @5xl:row-start-4 @5xl:pt-4 @5xl:pr-0 @5xl:pb-0 @5xl:pl-8 @6xl:pl-12">
              <div className="flex min-w-0 flex-1 items-center justify-between gap-3 @5xl:max-w-md">
                {s.href ? (
                  <Link
                    href={s.href}
                    className="group inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-foreground hover:text-primary"
                  >
                    {singleProduct
                      ? "View full details"
                      : `View all ${s.total > 1 ? `${s.total} ` : ""}models`}
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-0.5 @max-[22.5rem]:hidden"
                      aria-hidden="true"
                    />
                  </Link>
                ) : null}
                {several || counter ? (
                  <div className="ml-auto flex shrink-0 items-center gap-3">
                    <p className="font-heading font-bold tabular-nums @max-md:hidden">
                      {String(number).padStart(2, "0")}
                      <span className="text-sm font-medium text-muted-foreground">
                        {" "}
                        / {String(total).padStart(2, "0")}
                      </span>
                    </p>
                    <div className="flex rounded-full bg-background p-0.5 shadow-sm ring-1 ring-border">
                      <ControlButton label="Previous slide" onClick={previous}>
                        <ArrowLeft className="size-4" aria-hidden="true" />
                      </ControlButton>
                      <ControlButton
                        label={paused ? "Play slides" : "Pause slides"}
                        onClick={() => setPaused(!paused)}
                        className="motion-reduce:hidden"
                      >
                        {paused ? (
                          <Play className="size-3.5" aria-hidden="true" />
                        ) : (
                          <Pause className="size-3.5" aria-hidden="true" />
                        )}
                      </ControlButton>
                      <ControlButton label="Next slide" onClick={next}>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </ControlButton>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Every range by name and size; the line over the current one runs for 6 seconds
              and then moves the slider on. */}
          {several ? (
            <div className="border-t border-primary/10 bg-white/70">
              {/* Up over the border by its own width, so the row doesn't cut off the lines */}
              <ul
                ref={names}
                className="relative -mt-px flex gap-1.5 overflow-x-auto scroll-smooth px-5 pt-px [scrollbar-width:none] motion-reduce:scroll-auto @5xl:gap-3 @5xl:px-6 @5xl:[scrollbar-color:color-mix(in_srgb,var(--primary)_30%,transparent)_transparent] @5xl:[scrollbar-width:thin] @6xl:gap-4 @6xl:px-12"
              >
                {slides.map((slide, i) => (
                  <li
                    key={slide.id}
                    className={cn(
                      "min-w-[1.125rem] flex-1",
                      slides.length > NAMES_IN_VIEW
                        ? "@5xl:min-w-28"
                        : "@5xl:min-w-0",
                    )}
                  >
                    <button
                      type="button"
                      aria-label={`Show ${slide.title}`}
                      aria-current={i === index || undefined}
                      onClick={() => embla?.scrollTo(i)}
                      className={cn(
                        "group relative flex h-10 w-full flex-col items-start text-left text-[13px] leading-[1.05rem] transition-colors @5xl:h-full @5xl:min-h-[4.5rem] @5xl:py-3",
                        i === index
                          ? "font-semibold text-foreground"
                          : "text-foreground/70 hover:text-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full transition-colors @5xl:-top-px @5xl:h-[3px] @5xl:translate-y-0",
                          i === index
                            ? "bg-primary/35"
                            : "bg-primary/12 group-hover:bg-primary/30",
                        )}
                      >
                        {i === index && embla ? (
                          <span
                            onAnimationEnd={next}
                            className="hero-progress block h-full rounded-full bg-primary"
                          />
                        ) : null}
                      </span>
                      <span className="line-clamp-2 hidden @5xl:[display:-webkit-box]">
                        {slide.title}
                      </span>
                      {slide.total > 1 ? (
                        <span className="mt-auto hidden text-xs font-normal text-muted-foreground tabular-nums @5xl:block">
                          {slide.total} models
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* ── Highlights · models: they share the row, or one fills it. Pointing at them
            holds the slide (styles/hero.css); nothing else does, except the pause button ── */}
        <div
          key={`cards-${s.id}`}
          className={cn(
            "hero-cards mt-3 grid h-[12.5rem] gap-2.5 @5xl:h-[9.5rem] @5xl:gap-3",
            both &&
              "grid-rows-[4.5rem_minmax(0,1fr)] @5xl:grid-cols-2 @5xl:grid-rows-1 @6xl:grid-cols-[minmax(0,11fr)_minmax(0,13fr)]",
          )}
        >
          {hasHighlights ? (
            <ul
              style={columns(s.highlights.length, highlightRows)}
              className={cn(
                tileRow,
                "@5xl:gap-3",
                highlightRows === 2 && "@5xl:grid-rows-2",
                !both && highlightRows === 2 && "grid-rows-2",
              )}
            >
              {s.highlights.map((spec, i) => (
                <li
                  key={spec.label}
                  {...enter(i * 0.6 + 2)}
                  className={cn(
                    "flex min-w-0 snap-start items-center gap-3 rounded-2xl border bg-card px-3",
                    enter(0).className,
                  )}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/8 text-primary @5xl:@max-6xl:hidden">
                    <SpecIcon
                      label={spec.label}
                      icon={spec.icon}
                      className="size-[1.125rem]"
                    />
                  </span>
                  <span className="min-w-0">
                    <span
                      className="line-clamp-2 text-sm leading-[1.1rem] font-semibold"
                      title={spec.value}
                    >
                      {spec.value}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                      {spec.label}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {hasModels || !hasHighlights ? (
            <div
              {...enter(3)}
              className={cn(
                "flex min-h-0 min-w-0 flex-col rounded-2xl border bg-card p-3",
                enter(0).className,
              )}
            >
              <div className="flex shrink-0 items-center justify-between gap-2">
                <p className="text-sm leading-5 font-semibold">
                  {s.models.length === 1 ? "Model" : "Related models"}
                </p>
                {s.total > 1 ? (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {s.total} in this range
                  </span>
                ) : null}
              </div>
              {hasModels ? (
                <ul
                  style={columns(modelTiles, modelRows)}
                  className={cn(
                    tileRow,
                    "mt-2 flex-1",
                    modelRows === 2 && "@5xl:grid-rows-2",
                    threeColumns && "@5xl:@max-6xl:grid-cols-3",
                    !both && modelTiles > 1 && "grid-rows-2",
                    !both && modelRows === 1 && "@5xl:grid-rows-1",
                    modelTiles === 1 && "auto-cols-[100%]",
                  )}
                >
                  {shown.map((m, i) => (
                    <li
                      key={m.slug}
                      className={cn(
                        "min-h-0 min-w-0 snap-start",
                        threeColumns && i > 4 && "@5xl:@max-6xl:hidden",
                      )}
                    >
                      <ModelTile model={m} roomy={modelRows === 1} />
                    </li>
                  ))}
                  {hasRest ? (
                    <li className="min-h-0 min-w-0 snap-start">
                      <MoreModels
                        href={s.href}
                        title={s.title}
                        total={s.total}
                        images={s.models
                          .slice(shown.length)
                          .map((m) => m.image)
                          .filter((src): src is string => Boolean(src))
                          .slice(0, 2)}
                      />
                    </li>
                  ) : null}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  Ask us which models we can supply for your work.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </Container>
    </section>
  );
}

/** The photo's box, linked when the slide has a link. Photos stand on its bottom edge. */
function PhotoLink({
  href,
  focusable,
  children,
}: {
  href: string;
  focusable: boolean;
  children: ReactNode;
}) {
  const box =
    "relative mx-auto block h-[calc(100%-1rem)] w-[94%] @5xl:top-8 @5xl:h-[calc(100%-3.75rem)]";
  return href ? (
    <Link href={href} tabIndex={focusable ? 0 : -1} className={box}>
      {children}
    </Link>
  ) : (
    <div className={box}>{children}</div>
  );
}

/** A meter's dial behind the photo: its red arc shows how far along the slides are. */
function Dial({ value }: { value: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="30 40 740 370"
      className="pointer-events-none absolute bottom-0 left-1/2 max-h-full w-[94%] max-w-2xl -translate-x-1/2 text-primary"
    >
      <defs>
        <radialGradient id="hero-glow" cx="50%" cy="100%" r="100%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M40 410a360 360 0 0 1 720 0z" fill="url(#hero-glow)" />
      {/* The scale: thick arcs cut into dashes, 60 small marks with a larger one at every fifth */}
      <g fill="none" stroke="currentColor">
        <path
          d="M52 410a348 348 0 0 1 696 0"
          pathLength={60}
          strokeWidth="12"
          strokeDasharray="0.082 0.918"
          strokeDashoffset="0.041"
          opacity="0.22"
        />
        <path
          d="M48 410a352 352 0 0 1 704 0"
          pathLength={12}
          strokeWidth="20"
          strokeDasharray="0.028 0.972"
          strokeDashoffset="0.014"
          opacity="0.4"
        />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M70 410a330 330 0 0 1 660 0" opacity="0.14" />
        <path
          d="M70 410a330 330 0 0 1 660 0"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - value}
          opacity="0.75"
          className="transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none"
        />
      </g>
    </svg>
  );
}

function ControlButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "grid size-9 place-items-center rounded-full transition-colors hover:bg-primary/10 hover:text-primary",
        className,
      )}
    >
      {children}
    </button>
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
        "relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-white",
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

const tileBox =
  "flex h-full items-center rounded-xl border border-border/70 bg-background transition-colors";

/** One model. `roomy` (a single row): a larger photo and the full name. */
function ModelTile({
  model,
  roomy,
}: {
  model: HeroSlide["models"][number];
  roomy: boolean;
}) {
  return (
    <Link
      href={`/product/${model.slug}`}
      title={model.name}
      className={cn(
        tileBox,
        "group gap-2.5 px-2 hover:border-primary/40 hover:bg-primary/5",
        roomy && "@5xl:gap-3 @5xl:px-3",
      )}
    >
      <ModelThumb
        src={model.image}
        className={cn("size-9", roomy && "@5xl:size-14")}
      />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[13px] font-semibold transition-colors group-hover:text-primary">
          {model.label}
        </span>
        {model.brand ? (
          <span
            className={cn(
              "block truncate text-xs text-muted-foreground",
              roomy && "@5xl:hidden",
            )}
          >
            {model.brand}
          </span>
        ) : null}
        {roomy ? (
          <span className="mt-1 hidden text-xs leading-4 text-muted-foreground @5xl:line-clamp-2">
            {model.name}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

/** The box's last spot: photos of the next few models, and the way to the whole range. */
function MoreModels({
  href,
  title,
  total,
  images,
}: {
  href: string;
  title: string;
  total: number;
  images: string[];
}) {
  const body = (
    <>
      {images.length ? (
        <span className="flex shrink-0 -space-x-3 @5xl:@max-6xl:hidden">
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
        {href ? `View all ${total}` : `${total} models`}
      </span>
    </>
  );
  const box = cn(
    tileBox,
    "gap-2 border-dashed bg-muted/30 px-2.5 text-muted-foreground",
  );
  return href ? (
    <Link
      href={href}
      aria-label={`View all ${total} models: ${title}`}
      className={cn(
        box,
        "hover:border-primary/40 hover:bg-primary/5 hover:text-primary",
      )}
    >
      {body}
    </Link>
  ) : (
    <span className={box}>{body}</span>
  );
}

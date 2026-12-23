// src/components/admin/featured-form.tsx
// Add / edit one home-page slide: a product group (title, text, group photo) with the
// models it covers, an optional price, up to six highlight tiles and a "View all" link.
// A scaled copy of the real home-page slider previews the slide as it's edited.
"use client";

import {
  ArrowDown,
  ArrowUp,
  Boxes,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Eye,
  EyeOff,
  Gauge,
  ImagePlus,
  Images,
  Link2,
  ListPlus,
  Loader2,
  type LucideIcon,
  MessageSquareQuote,
  MonitorSmartphone,
  MoveHorizontal,
  Plus,
  Search,
  Sparkles,
  Tag,
  Tags,
  TriangleAlert,
  Type,
  X,
} from "lucide-react";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { HeroSlider } from "@/components/home/hero-slider";
import {
  autoSpecIcon,
  isSpecIconId,
  SPEC_ICON_GROUPS,
  SPEC_ICON_IDS,
  SPEC_ICONS,
  SpecIcon,
} from "@/components/home/spec-icon";
import type { LinkOption, SlideModel } from "@/lib/admin/featured";
import {
  type FeaturedFormState,
  getHeroUploadTicket,
  type PickerProduct,
  saveFeatured,
  searchProductsForSlide,
} from "@/lib/admin/featured-actions";
import { productStatusName } from "@/lib/admin/labels";
import type { HeroSlide } from "@/lib/catalog/hero";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { area, btn, card, input, primary } from "./styles";
import { Thumb, thumbUrl } from "./thumb";

type Row = { label: string; value: string; icon?: string };
type KeyedRow = Row & { key: number };
type PriceMode = "quote" | "from" | "range";

export type FeaturedFormValues = {
  id: string;
  position: number;
  active: boolean;
  title: string;
  text: string;
  tagline: string;
  priceMin: number | null;
  priceMax: number | null;
  image: string;
  highlights: Row[];
  linkHref: string;
  models: SlideModel[];
  updatedAt: string;
};

const TITLE_MAX = 60;
const TEXT_MAX = 220;
const TAGLINE_MAX = 80;
const MAX_HIGHLIGHTS = 6;
/** What the home-page box holds before "View all": beside highlights, and without them. */
const SHOWN_WITH_HIGHLIGHTS = 8;
const SHOWN_WITHOUT = 12;
/** The home page is laid out for this width; the preview scales it down. */
const PREVIEW_WIDTH = 1280;
const PREVIEW_MAX_SCALE = 0.72;

export function FeaturedForm({
  slide,
  uploadsEnabled,
  links,
  maxModels,
  counter,
}: {
  slide?: FeaturedFormValues;
  uploadsEnabled: boolean;
  links: LinkOption[];
  maxModels: number;
  /** Its place in the slider (0-based) and the slider's size, for the preview. */
  counter: { index: number; total: number };
}) {
  const [state, formAction, pending] = useActionState<
    FeaturedFormState,
    FormData
  >(saveFeatured, {});
  const [dirty, setDirty] = useState(false);
  const [title, setTitle] = useState(slide?.title ?? "");
  const [text, setText] = useState(slide?.text ?? "");
  const [tagline, setTagline] = useState(slide?.tagline ?? "");
  const [models, setModels] = useState<SlideModel[]>(slide?.models ?? []);
  const nextKey = useRef(0);
  const [highlights, setHighlights] = useState<KeyedRow[]>(() =>
    (slide?.highlights ?? []).map((r) => ({ ...r, key: nextKey.current++ })),
  );
  const [image, setImage] = useState(slide?.image ?? "");
  const [linkHref, setLinkHref] = useState(slide?.linkHref ?? "");
  const [active, setActive] = useState(slide?.active ?? true);
  const [priceMode, setPriceMode] = useState<PriceMode>(
    slide?.priceMin == null
      ? "quote"
      : slide.priceMax == null
        ? "from"
        : "range",
  );
  const [priceMin, setPriceMin] = useState(String(slide?.priceMin ?? ""));
  const [priceMax, setPriceMax] = useState(String(slide?.priceMax ?? ""));

  const uid = useId();
  const fid = (name: string) => `${uid}-${name}`;
  // A field error disappears once that field is changed, until the next save
  const [cleared, setCleared] = useState<string[]>([]);
  const errors = Object.fromEntries(
    Object.entries(state.fieldErrors ?? {}).filter(
      ([k]) => !cleared.includes(k),
    ),
  );
  const clear = (key: string) => {
    setDirty(true);
    setCleared((c) => (c.includes(key) ? c : [...c, key]));
  };

  useEffect(() => {
    setCleared([]);
    if (state.ok) setDirty(false);
  }, [state]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const first = Object.keys(state.fieldErrors ?? {})[0];
    if (first) document.getElementById(`${uid}-${first}`)?.focus();
  }, [state, uid]);

  /** Scrolls to a field and puts the cursor in it. */
  const jumpTo = (target: string) => {
    const el = document.getElementById(fid(target));
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el.matches("input, textarea, select, button")) {
      el.focus({ preventScroll: true });
    }
  };

  const num = (v: string) => Number(v.replace(/[,৳\s]/g, "")) || 0;
  const min = priceMode === "quote" ? 0 : num(priceMin);
  const max = priceMode === "range" ? num(priceMax) : 0;
  const filledHighlights = highlights
    .map(({ label, value, icon }) => ({
      label: label.trim(),
      value: value.trim(),
      ...(icon ? { icon } : {}),
    }))
    .filter((r) => r.label || r.value);
  const published = models.filter((m) => m.status === "ACTIVE");
  const capacity = filledHighlights.length
    ? SHOWN_WITH_HIGHLIGHTS
    : SHOWN_WITHOUT;

  // What the home page would show right now (unpublished models are left off there too)
  const preview: HeroSlide = {
    id: slide?.id ?? "new",
    title: title.trim() || "Slide title",
    text: text.trim() || "A sentence or two about the product range.",
    tagline: tagline.trim(),
    priceMin: min > 0 ? min : null,
    priceMax: min > 0 && max > min ? max : null,
    image,
    highlights: filledHighlights.filter((r) => r.value),
    href: linkHref,
    models: published.map((m) => ({
      slug: m.id,
      label: m.label,
      name: m.name,
      brand: m.brand,
      image: m.image,
    })),
    total: Math.max(
      links.find((l) => l.href === linkHref)?.count ?? 0,
      published.length,
    ),
  };

  const checks = [
    {
      label: "Title and text",
      done: title.trim().length >= 3 && text.trim().length >= 10,
      target: title.trim().length >= 3 ? "text" : "title",
    },
    { label: "Group photo", done: Boolean(image), target: "image" },
    {
      label:
        published.length > 1
          ? `${published.length} published models`
          : "Published models",
      done: published.length > 0,
      target: "productIds",
    },
    { label: "“View all” link", done: Boolean(linkHref), target: "linkHref" },
  ];
  const doneCount = checks.filter((c) => c.done).length;

  return (
    <form
      noValidate
      onChange={() => setDirty(true)}
      // Submit manually so React doesn't clear the form when the server sends back errors
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      {slide ? (
        <>
          <input type="hidden" name="id" value={slide.id} />
          <input
            type="hidden"
            name="updatedAt"
            value={state.updatedAt ?? slide.updatedAt}
          />
        </>
      ) : null}
      <input type="hidden" name="image" value={image} />
      <input
        type="hidden"
        name="productIds"
        value={JSON.stringify(models.map((m) => m.id))}
      />
      <input
        type="hidden"
        name="highlights"
        value={JSON.stringify(filledHighlights)}
      />
      <input
        type="hidden"
        name="priceMin"
        value={priceMode === "quote" ? "" : priceMin}
      />
      <input
        type="hidden"
        name="priceMax"
        value={priceMode === "range" ? priceMax : ""}
      />

      <SlidePreview
        slide={preview}
        counter={counter}
        active={active}
        left={models.length - published.length}
      />

      <div className="min-w-0 space-y-6">
        <Section
          icon={Type}
          title="Slide text"
          description="The heading and sentence above the photo."
        >
          <Field
            id={fid("title")}
            label="Title"
            error={errors.title}
            counter={`${title.length}/${TITLE_MAX}`}
            hint="The product range, e.g. “Digital Multimeters” or “Insulation Testers”."
          >
            <input
              id={fid("title")}
              name="title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                clear("title");
              }}
              maxLength={TITLE_MAX}
              placeholder="Digital Multimeters"
              aria-invalid={Boolean(errors.title)}
              className={cn(input, "h-11 text-base font-semibold")}
            />
          </Field>
          <Field
            id={fid("text")}
            label="Text"
            error={errors.text}
            counter={`${text.length}/${TEXT_MAX}`}
            hint="A sentence or two about the range. Two lines show on the slide."
          >
            <textarea
              id={fid("text")}
              name="text"
              rows={3}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                clear("text");
              }}
              maxLength={TEXT_MAX}
              aria-invalid={Boolean(errors.text)}
              className={area}
            />
          </Field>
          <Field
            id={fid("tagline")}
            label="Tagline"
            optional
            error={errors.tagline}
            counter={`${tagline.length}/${TAGLINE_MAX}`}
            hint="A short line on the price card, e.g. “True-RMS · CAT III / CAT IV”."
          >
            <input
              id={fid("tagline")}
              name="tagline"
              value={tagline}
              onChange={(e) => {
                setTagline(e.target.value);
                clear("tagline");
              }}
              maxLength={TAGLINE_MAX}
              aria-invalid={Boolean(errors.tagline)}
              className={input}
            />
          </Field>
        </Section>

        <Section
          icon={Boxes}
          title="Models"
          description="The products this slide covers, in the order they appear on it."
          aside={
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
              {models.length}/{maxModels}
            </span>
          }
        >
          <ModelPicker
            id={fid("productIds")}
            models={models}
            max={maxModels}
            capacity={capacity}
            error={errors.productIds}
            onChange={(next) => {
              setModels(next);
              clear("productIds");
            }}
          />
        </Section>

        <Section
          icon={Gauge}
          title="Highlights"
          description="Facts the whole range shares, as tiles in the middle of the slide."
          aside={
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
              {highlights.length}/{MAX_HIGHLIGHTS}
            </span>
          }
        >
          <HighlightsEditor
            id={fid("highlights")}
            rows={highlights}
            error={errors.highlights}
            newKey={() => nextKey.current++}
            onChange={(next) => {
              setHighlights(next);
              clear("highlights");
            }}
          />
        </Section>
      </div>

      <div className="space-y-6">
        <section className={cn(card, "p-5")}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-heading text-sm font-semibold">
              Slide checklist
            </h2>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                doneCount === checks.length
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-800",
              )}
            >
              {doneCount}/{checks.length}
            </span>
          </div>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Slide checklist"
            aria-valuemin={0}
            aria-valuemax={checks.length}
            aria-valuenow={doneCount}
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width]",
                doneCount === checks.length ? "bg-emerald-500" : "bg-amber-500",
              )}
              style={{ width: `${(doneCount / checks.length) * 100}%` }}
            />
          </div>
          <ul className="mt-4 space-y-0.5">
            {checks.map((c) => (
              <li key={c.target}>
                <button
                  type="button"
                  onClick={() => jumpTo(c.target)}
                  className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted/60"
                >
                  {c.done ? (
                    <CheckCircle2
                      className="size-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="size-4 shrink-0 text-muted-foreground/50"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={cn(
                      "flex-1",
                      c.done ? "text-muted-foreground" : "font-medium",
                    )}
                  >
                    {c.label}
                    <span className="sr-only">
                      {c.done ? " (done)" : " (missing)"}
                    </span>
                  </span>
                  {c.done ? null : (
                    <span className="text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      Add
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <Section icon={active ? Eye : EyeOff} title="Visibility">
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors hover:bg-muted/40 has-checked:border-emerald-300 has-checked:bg-emerald-50/50">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Show on the home page</span>
              <span className="text-xs text-muted-foreground">
                {active
                  ? `Slide ${counter.index + 1} of ${counter.total}.`
                  : "Kept here, but hidden from customers."}
              </span>
            </span>
            <input
              type="checkbox"
              name="active"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="relative h-5 w-9 shrink-0 rounded-full bg-muted-foreground/25 transition-colors peer-checked:bg-emerald-600 peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-500/20 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4"
            />
          </label>
        </Section>

        <Section icon={Images} title="Slide photo">
          <HeroImageField
            id={fid("image")}
            url={image}
            title={title}
            uploadsEnabled={uploadsEnabled}
            error={errors.image}
            onUrl={(next) => {
              setImage(next);
              clear("image");
            }}
          />
        </Section>

        <Section icon={Tags} title="Price">
          <fieldset className="grid grid-cols-3 gap-1 rounded-xl bg-muted/70 p-1">
            <legend className="sr-only">Price type</legend>
            {(
              [
                ["quote", "On request", MessageSquareQuote],
                ["from", "From", Tag],
                ["range", "Range", MoveHorizontal],
              ] as const
            ).map(([value, label, Icon]) => (
              <label
                key={value}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground has-checked:bg-background has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-primary/30"
              >
                <input
                  type="radio"
                  value={value}
                  checked={priceMode === value}
                  onChange={() => {
                    setPriceMode(value);
                    clear("priceMin");
                    clear("priceMax");
                  }}
                  className="sr-only"
                />
                <Icon className="size-3.5" aria-hidden="true" />
                {label}
              </label>
            ))}
          </fieldset>
          {priceMode === "quote" ? (
            <p className="flex gap-2.5 rounded-xl bg-sky-50 p-3 text-sm text-sky-900 ring-1 ring-sky-600/15 ring-inset">
              <MessageSquareQuote
                className="mt-0.5 size-4 shrink-0 text-sky-600"
                aria-hidden="true"
              />
              The card says “On request” with a “Get a quote” button.
            </p>
          ) : (
            <div
              className={cn(
                "grid gap-3",
                priceMode === "range" && "grid-cols-2",
              )}
            >
              <Field
                id={fid("priceMin")}
                label={priceMode === "range" ? "From" : "Starting from"}
                error={errors.priceMin}
              >
                <Taka>
                  <input
                    id={fid("priceMin")}
                    inputMode="numeric"
                    value={priceMin}
                    onChange={(e) => {
                      setPriceMin(e.target.value);
                      clear("priceMin");
                    }}
                    aria-invalid={Boolean(errors.priceMin)}
                    className={cn(input, "pl-8 font-medium tabular-nums")}
                  />
                </Taka>
              </Field>
              {priceMode === "range" ? (
                <Field id={fid("priceMax")} label="To" error={errors.priceMax}>
                  <Taka>
                    <input
                      id={fid("priceMax")}
                      inputMode="numeric"
                      value={priceMax}
                      onChange={(e) => {
                        setPriceMax(e.target.value);
                        clear("priceMax");
                      }}
                      aria-invalid={Boolean(errors.priceMax)}
                      className={cn(input, "pl-8 font-medium tabular-nums")}
                    />
                  </Taka>
                </Field>
              ) : null}
            </div>
          )}
        </Section>

        <Section icon={Link2} title="“View all” link">
          <Field
            id={fid("linkHref")}
            label="Opens"
            error={errors.linkHref}
            hint="Choose the category the slide is about: the photo and “View all” open it, and the slide shows how many models it has."
          >
            <select
              id={fid("linkHref")}
              name="linkHref"
              value={linkHref}
              onChange={(e) => {
                setLinkHref(e.target.value);
                clear("linkHref");
              }}
              aria-invalid={Boolean(errors.linkHref)}
              className={input}
            >
              <option value="">No link</option>
              {slide?.linkHref &&
              !links.some((l) => l.href === slide.linkHref) ? (
                <option value={slide.linkHref}>
                  Current: {slide.linkHref}
                </option>
              ) : null}
              {groupLinks(links).map(([group, items]) => (
                <optgroup key={group} label={group}>
                  {items.map((l) => (
                    <option key={l.href} value={l.href}>
                      {l.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
        </Section>
      </div>

      {/* Always-reachable save bar */}
      <div className="sticky bottom-4 z-20 lg:col-span-2">
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur transition-colors sm:px-5",
            dirty && !pending && "border-amber-500/40",
          )}
        >
          <div
            role={state.error && !pending ? "alert" : "status"}
            className="mr-auto min-w-0 text-sm"
          >
            {pending ? (
              <span className="text-muted-foreground">Saving…</span>
            ) : state.error ? (
              <span className="text-destructive">{state.error}</span>
            ) : dirty ? (
              <span className="inline-flex items-center gap-2 font-medium text-amber-800">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-500 opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
                </span>
                Unsaved changes
              </span>
            ) : state.ok ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <Check className="size-4" aria-hidden="true" />
                Saved. The home page shows it now.
              </span>
            ) : (
              <span className="text-muted-foreground">
                {slide
                  ? "No changes yet"
                  : "Fill in the slide, then add it to the slider."}
              </span>
            )}
          </div>
          <button type="submit" disabled={pending} className={primary}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-4" aria-hidden="true" />
            )}
            {slide ? "Save slide" : "Add to slider"}
          </button>
        </div>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------- pieces */

/** [["Electrical", [...links]], ...] in the order given. */
const groupLinks = (links: LinkOption[]) => {
  const groups = new Map<string, LinkOption[]>();
  for (const l of links)
    groups.set(l.group, [...(groups.get(l.group) ?? []), l]);
  return [...groups.entries()];
};

function Section({
  icon: Icon,
  title,
  description,
  aside,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Right of the title, e.g. a count. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cn(card, "overflow-hidden")}>
      <header className="flex items-center gap-3 border-b bg-muted/20 px-5 py-3.5">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/15"
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-sm font-semibold">{title}</h2>
          {description ? (
            <p className="text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {aside}
      </header>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  optional,
  error,
  hint,
  counter,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  hint?: string;
  counter?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium">
          {label}
          {optional ? (
            <span className="font-normal text-muted-foreground">
              {" "}
              · optional
            </span>
          ) : null}
        </label>
        {counter ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            {counter}
          </span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function Taka({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex w-8 items-center justify-center text-sm font-medium text-muted-foreground"
      >
        ৳
      </span>
      {children}
    </div>
  );
}

/**
 * The real home-page slider with just this slide, laid out at desktop width and
 * scaled down to fit. Inert: nothing in it can be clicked or focused.
 */
function SlidePreview({
  slide,
  counter,
  active,
  left,
}: {
  slide: HeroSlide;
  counter: { index: number; total: number };
  active: boolean;
  /** Unpublished models left off. */
  left: number;
}) {
  const [open, setOpen] = useState(true);
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 0.6, height: 0 });

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!open || !o || !i) return;
    const measure = () => {
      const scale = Math.min(PREVIEW_MAX_SCALE, o.clientWidth / PREVIEW_WIDTH);
      setFit({ scale, height: Math.ceil(i.offsetHeight * scale) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, [open]);

  return (
    <section
      aria-label="Live preview"
      className={cn(card, "hidden overflow-hidden lg:col-span-2 lg:block")}
    >
      <header className="flex flex-wrap items-center gap-3 border-b bg-muted/20 px-5 py-3">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/15"
        >
          <MonitorSmartphone className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-sm font-semibold">Live preview</h2>
          <p className="text-xs text-muted-foreground">
            The home page as a desktop visitor sees it. Updates as you edit.
          </p>
        </div>
        {active ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/15 ring-inset">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Slide {counter.index + 1} of {counter.total}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <EyeOff className="size-3.5" aria-hidden="true" />
            Hidden from the home page
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {open ? "Hide" : "Show"}
          <ChevronDown
            className={cn(
              "size-3.5 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
      </header>
      {open ? (
        <div className="bg-[radial-gradient(circle_at_1px_1px,var(--color-border)_1px,transparent_0)] bg-size-[16px_16px] p-5">
          <div
            className="mx-auto overflow-hidden rounded-xl border bg-background shadow-md"
            style={{ maxWidth: PREVIEW_WIDTH * PREVIEW_MAX_SCALE }}
          >
            {/* Browser frame */}
            <div className="flex items-center gap-1.5 border-b bg-muted/40 px-3 py-2">
              <span className="size-2 rounded-full bg-red-400/70" />
              <span className="size-2 rounded-full bg-amber-400/70" />
              <span className="size-2 rounded-full bg-emerald-400/70" />
              <span className="ml-3 rounded-md bg-background px-3 py-0.5 text-[11px] text-muted-foreground ring-1 ring-border">
                Home page
              </span>
            </div>
            <div
              ref={outer}
              className="relative overflow-hidden"
              style={{ height: fit.height || 360 }}
            >
              <div
                ref={inner}
                inert
                className="absolute top-0 left-0 origin-top-left select-none"
                style={{
                  width: PREVIEW_WIDTH,
                  transform: `scale(${fit.scale})`,
                }}
              >
                <HeroSlider slides={[slide]} counter={counter} />
              </div>
            </div>
          </div>
          {!slide.image || left ? (
            <ul className="mx-auto mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-amber-800">
              {!slide.image ? (
                <li className="inline-flex items-center gap-1.5">
                  <TriangleAlert className="size-3.5" aria-hidden="true" />
                  No photo yet: the middle of the slide is empty.
                </li>
              ) : null}
              {left ? (
                <li className="inline-flex items-center gap-1.5">
                  <TriangleAlert className="size-3.5" aria-hidden="true" />
                  {left} unpublished model{left === 1 ? " is" : "s are"} left
                  off until published.
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const iconBtn =
  "grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30";

function ModelPicker({
  id,
  models,
  max,
  capacity,
  error,
  onChange,
}: {
  id: string;
  models: SlideModel[];
  max: number;
  /** How many the home-page box holds. */
  capacity: number;
  error?: string;
  onChange: (next: SlideModel[]) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PickerProduct[]>([]);
  const [searching, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chosen = new Set(models.map((m) => m.id));
  const full = models.length >= max;
  const addable = results.filter((r) => !chosen.has(r.id));

  const add = (items: PickerProduct[]) =>
    onChange(
      [...models, ...items.filter((r) => !chosen.has(r.id))].slice(0, max),
    );
  const move = (i: number, by: -1 | 1) => {
    const next = [...models];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  const search = (term: string) => {
    setQ(term);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      start(async () => setResults(await searchProductsForSlide(term)));
    }, 250);
  };

  // The home page lists published models only; a full box keeps its last spot for "View all"
  const published = models.filter((m) => m.status === "ACTIVE");
  const fits = published.length <= capacity;
  const shownIds = new Set(
    (fits ? published : published.slice(0, capacity - 1)).map((m) => m.id),
  );
  const more = published.length - shownIds.size;
  const cutoff = fits
    ? -1
    : models.findIndex((m) => m.status === "ACTIVE" && !shownIds.has(m.id));

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id={id}
            type="search"
            value={q}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
            placeholder={
              full
                ? `That's the maximum of ${max} models`
                : "Search by model, name, brand or category"
            }
            aria-label="Search products to add"
            aria-invalid={Boolean(error)}
            autoComplete="off"
            disabled={full}
            className={cn(input, "h-11 pl-9")}
          />
          {searching ? (
            <Loader2
              className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
          ) : null}
        </div>
        {results.length ? (
          <div className="overflow-hidden rounded-xl border shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <span>
                {results.length} found
                {results.length === 30 ? " (first 30)" : ""}
              </span>
              <span className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={!addable.length || full}
                  onClick={() => add(addable)}
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:pointer-events-none disabled:opacity-40"
                >
                  <ListPlus className="size-3.5" aria-hidden="true" />
                  Add all {addable.length || ""}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQ("");
                    setResults([]);
                  }}
                  className="font-medium hover:text-foreground"
                >
                  Close
                </button>
              </span>
            </div>
            <ul className="max-h-72 divide-y overflow-y-auto">
              {results.map((r) => {
                const added = chosen.has(r.id);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      disabled={added || full}
                      onClick={() => add([r])}
                      className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/60 disabled:cursor-default disabled:hover:bg-transparent"
                    >
                      <ModelPhoto src={r.image} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {r.label}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[r.brand, r.name].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {r.status !== "ACTIVE" ? (
                        <span className="shrink-0 text-xs text-amber-700">
                          {productStatusName[r.status]}
                        </span>
                      ) : null}
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                          added
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-primary/10 text-primary",
                        )}
                      >
                        {added ? (
                          <>
                            <Check className="size-3" aria-hidden="true" />
                            Added
                          </>
                        ) : (
                          <>
                            <Plus className="size-3" aria-hidden="true" />
                            Add
                          </>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : q.trim().length >= 2 && !searching ? (
          <p className="text-sm text-muted-foreground">No products found.</p>
        ) : null}
      </div>

      {/* Chosen */}
      {models.length ? (
        <div className="overflow-hidden rounded-xl border">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-muted/40 px-3 py-2 text-xs">
            <span className="font-semibold tracking-wide text-muted-foreground uppercase">
              On this slide · {models.length}
            </span>
            <span className="text-muted-foreground">
              {more
                ? `First ${shownIds.size} shown, then “View all”`
                : `All ${published.length} shown · room for ${capacity - published.length} more`}
            </span>
            <button
              type="button"
              onClick={() => onChange([])}
              className="ml-auto font-medium text-muted-foreground hover:text-destructive"
            >
              Remove all
            </button>
          </div>
          <ol className="max-h-[28rem] overflow-y-auto">
            {models.map((m, i) => {
              const live = m.status === "ACTIVE";
              const behind = live && !shownIds.has(m.id);
              return (
                <li key={m.id} className="border-t first:border-t-0">
                  {i === cutoff ? (
                    <div
                      aria-hidden="true"
                      className="flex items-center gap-2 border-b border-dashed bg-muted/50 px-3 py-1.5 text-[11px] font-medium text-muted-foreground"
                    >
                      <EyeOff className="size-3.5" />
                      Below this line: behind “+{more} more model
                      {more === 1 ? "" : "s"}”
                    </div>
                  ) : null}
                  <div
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 text-sm",
                      behind && "bg-muted/30",
                      !live && "bg-amber-50/50",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-md text-[11px] font-semibold tabular-nums",
                        live && !behind
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {i + 1}
                    </span>
                    <ModelPhoto src={m.image} />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate font-semibold",
                          behind && "text-muted-foreground",
                        )}
                      >
                        {m.label}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[m.brand, m.name].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {!live ? (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 text-xs text-amber-700"
                        title="Unpublished products don't show on the slide"
                      >
                        <TriangleAlert
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        {productStatusName[m.status]}
                      </span>
                    ) : null}
                    <span className="flex shrink-0">
                      <button
                        type="button"
                        className={iconBtn}
                        disabled={i === 0}
                        onClick={() => move(i, -1)}
                        aria-label={`Move ${m.label} up`}
                      >
                        <ArrowUp className="size-4" />
                      </button>
                      <button
                        type="button"
                        className={iconBtn}
                        disabled={i === models.length - 1}
                        onClick={() => move(i, 1)}
                        aria-label={`Move ${m.label} down`}
                      >
                        <ArrowDown className="size-4" />
                      </button>
                      <button
                        type="button"
                        className={cn(
                          iconBtn,
                          "hover:bg-destructive/10 hover:text-destructive",
                        )}
                        onClick={() =>
                          onChange(models.filter((x) => x.id !== m.id))
                        }
                        aria-label={`Remove ${m.label}`}
                      >
                        <X className="size-4" />
                      </button>
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="grid place-items-center gap-2 rounded-xl border border-dashed bg-muted/20 px-6 py-8 text-center">
          <span className="grid size-10 place-items-center rounded-full bg-background ring-1 ring-border">
            <Boxes
              className="size-5 text-muted-foreground"
              aria-hidden="true"
            />
          </span>
          <p className="text-sm font-medium">No models yet</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            Search above, e.g. “multimeter” or “Fluke 87”, and add the ones this
            slide covers. Their model numbers show on the slide.
          </p>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        The slide holds {capacity} models{" "}
        {capacity === SHOWN_WITH_HIGHLIGHTS
          ? "beside the highlights (12 without them)"
          : "when there are no highlights (8 with them)"}
        . Put the best sellers first.
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

/** Small product photo in the picker lists. */
function ModelPhoto({ src }: { src: string | null }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white ring-1 ring-border">
      {src ? (
        <Thumb src={src} width={72} className="p-0.5" />
      ) : (
        <Boxes className="size-4 text-muted-foreground/50" aria-hidden="true" />
      )}
    </span>
  );
}

function HeroImageField({
  id,
  url,
  title,
  uploadsEnabled,
  error,
  onUrl,
}: {
  id: string;
  url: string;
  /** Names the uploaded file. */
  title: string;
  uploadsEnabled: boolean;
  error?: string;
  onUrl: (url: string) => void;
}) {
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const use = (next: string) => {
    setBroken(false);
    onUrl(next);
  };

  const upload = (file: File) =>
    start(async () => {
      setUploadError(null);
      try {
        if (!file.type.startsWith("image/"))
          throw new Error("Choose an image file.");
        if (file.size > MAX_UPLOAD_BYTES)
          throw new Error("The image is over 10 MB.");
        const ticket = await getHeroUploadTicket(title);
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        use(res.secure_url);
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : "Upload failed.");
      }
      setStatus(null);
    });

  return (
    <div className="space-y-3">
      <button
        type="button"
        id={id}
        disabled={!uploadsEnabled || busy}
        onClick={() => fileRef.current?.click()}
        aria-label={url ? "Replace photo" : "Upload photo"}
        className="group relative grid aspect-[3/2] w-full place-items-center overflow-hidden rounded-xl border bg-linear-to-b from-muted/60 to-background transition-colors enabled:hover:border-primary/40 disabled:cursor-default"
      >
        {url && !broken ? (
          // biome-ignore lint/performance/noImgElement: admin preview of any image source
          <img
            src={thumbUrl(url, 720)}
            alt=""
            onError={() => setBroken(true)}
            className="size-full object-contain p-3 drop-shadow-[0_12px_10px_rgba(0,0,0,0.18)]"
          />
        ) : (
          <span className="grid justify-items-center gap-2 px-6 text-center text-sm text-muted-foreground">
            <ImagePlus className="size-7 opacity-60" aria-hidden="true" />
            {broken ? "This image can't be loaded." : "Add a group photo"}
          </span>
        )}
        {uploadsEnabled ? (
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-linear-to-t from-black/55 to-transparent px-3 pt-6 pb-2 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="size-3.5" aria-hidden="true" />
            )}
            {busy ? (status ?? "Uploading…") : url ? "Replace photo" : "Upload"}
          </span>
        ) : null}
        {busy ? (
          <span className="absolute inset-0 grid place-items-center bg-background/70 text-sm font-medium">
            {status ?? "Uploading…"}
          </span>
        ) : null}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/webp,image/avif,image/jpeg"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <span className="flex gap-2">
        <input
          type="url"
          aria-label="Image link"
          placeholder="…or paste a link (https://)"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (link.trim()) {
                use(link.trim());
                setLink("");
              }
            }
          }}
          className={cn(input, "h-9")}
        />
        <button
          type="button"
          disabled={!link.trim()}
          onClick={() => {
            use(link.trim());
            setLink("");
          }}
          className={btn}
        >
          <Link2 className="size-4" aria-hidden="true" />
          Use
        </button>
      </span>
      <p
        role={uploadError || error ? "alert" : "status"}
        className={cn(
          "text-xs",
          uploadError || error
            ? "text-sm text-destructive"
            : "text-muted-foreground",
        )}
      >
        {uploadError ??
          error ??
          (uploadsEnabled
            ? "Several models together on a transparent or white background, about 1200 × 800. Click the box to upload."
            : "Uploading isn't set up yet (Cloudinary keys missing). You can paste a link meanwhile.")}
      </p>
    </div>
  );
}

const PICKER_WIDTH = 304;
const PICKER_HEIGHT = 556;

/**
 * The icon square on a highlight tile: opens a grid of icons. "Auto" (no icon saved)
 * picks one from the label, as before. The panel is portalled so cards don't clip it.
 */
function IconPicker({
  label,
  value,
  name,
  onChange,
}: {
  label: string;
  value?: string;
  /** For screen readers, e.g. "highlight 2". */
  name: string;
  onChange: (icon: string | undefined) => void;
}) {
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    height: number;
  } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const open = pos !== null;
  const chosen = isSpecIconId(value) ? value : undefined;
  const Auto = autoSpecIcon(label);

  const toggle = () => {
    if (open || !button.current) {
      setPos(null);
      return;
    }
    const r = button.current.getBoundingClientRect();
    const left = Math.max(
      12,
      Math.min(r.left, window.innerWidth - PICKER_WIDTH - 12),
    );
    // Below the button if it fits, else above, else wherever there's most room (it scrolls)
    const room = window.innerHeight - 24;
    const height = Math.min(PICKER_HEIGHT, room);
    const below = r.bottom + 6;
    const top =
      below + height <= window.innerHeight - 12
        ? below
        : r.top - height - 6 >= 12
          ? r.top - height - 6
          : Math.max(12, window.innerHeight - 12 - height);
    setPos({ top, left, height });
  };

  const pick = (icon: string | undefined) => {
    onChange(icon);
    setPos(null);
    button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || button.current?.contains(t)) return;
      setPos(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setPos(null);
      button.current?.focus();
    };
    const close = () => setPos(null);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    panel.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Icon for ${name}: ${chosen ? SPEC_ICONS[chosen].name : "auto"}. Change icon`}
        title="Change icon"
        className={cn(
          "group/icon relative grid size-10 shrink-0 place-items-center rounded-lg ring-1 transition-colors",
          chosen
            ? "bg-primary/10 text-primary ring-primary/20 hover:bg-primary/15"
            : "bg-muted text-muted-foreground ring-transparent hover:bg-muted/70 hover:text-foreground hover:ring-border",
          open && "ring-2 ring-primary/40",
        )}
      >
        <SpecIcon label={label} icon={chosen} className="size-5" />
        <ChevronDown
          aria-hidden="true"
          className="absolute -right-1 -bottom-1 size-4 rounded-full bg-background p-0.5 text-muted-foreground shadow-sm ring-1 ring-border"
        />
      </button>
      {open
        ? createPortal(
            <div
              ref={panel}
              role="dialog"
              aria-label={`Choose an icon for ${name}`}
              style={{
                top: pos.top,
                left: pos.left,
                width: PICKER_WIDTH,
                maxHeight: pos.height,
              }}
              className="fixed z-50 flex flex-col rounded-xl border bg-popover p-2 text-popover-foreground shadow-xl"
            >
              <button
                type="button"
                aria-pressed={!chosen}
                aria-label="Auto: pick the icon from the label"
                onClick={() => pick(undefined)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted",
                  !chosen && "bg-primary/10 text-primary",
                )}
              >
                <span className="grid size-7 place-items-center rounded-md bg-background ring-1 ring-border">
                  <Auto className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 font-medium">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    Auto
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    Picked from the label
                  </span>
                </span>
                {!chosen ? (
                  <Check className="size-4 shrink-0" aria-hidden="true" />
                ) : null}
              </button>
              <div className="my-2 h-px bg-border" />
              <div className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1 pb-0.5">
                {SPEC_ICON_GROUPS.map((group) => (
                  <fieldset key={group} className="min-w-0">
                    <legend className="px-1 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {group}
                    </legend>
                    <div className="grid grid-cols-8 gap-1">
                      {SPEC_ICON_IDS.filter(
                        (id) => SPEC_ICONS[id].group === group,
                      ).map((id) => {
                        const { icon: Icon, name: iconName } = SPEC_ICONS[id];
                        const on = chosen === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            aria-pressed={on}
                            aria-label={iconName}
                            title={iconName}
                            onClick={() => pick(id)}
                            className={cn(
                              "grid aspect-square place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none",
                              on &&
                                "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                            )}
                          >
                            <Icon className="size-4" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function HighlightsEditor({
  id,
  rows,
  error,
  newKey,
  onChange,
}: {
  id: string;
  rows: KeyedRow[];
  error?: string;
  newKey: () => number;
  onChange: (rows: KeyedRow[]) => void;
}) {
  const focusKey = useRef(-1);
  const edit = (key: number, patch: Partial<Row>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-3">
      <ol className="grid gap-3 sm:grid-cols-2">
        {rows.map((r, i) => (
          <li
            key={r.key}
            className="group relative flex gap-3 rounded-xl border bg-card p-3 shadow-xs transition-colors focus-within:border-primary/40"
          >
            <IconPicker
              label={r.label}
              value={r.icon}
              name={`highlight ${i + 1}`}
              onChange={(icon) => edit(r.key, { icon })}
            />
            <span className="min-w-0 flex-1 space-y-1.5">
              <input
                id={i === 0 ? id : undefined}
                ref={(el) => {
                  // Put the cursor in a tile just added
                  if (el && r.key === focusKey.current) {
                    el.focus();
                    focusKey.current = -1;
                  }
                }}
                aria-label={`Highlight ${i + 1} value`}
                placeholder="Value, e.g. CAT IV 600 V"
                value={r.value}
                maxLength={40}
                onChange={(e) => edit(r.key, { value: e.target.value })}
                className={cn(input, "h-9 font-semibold")}
              />
              <input
                aria-label={`Highlight ${i + 1} label`}
                placeholder="Label, e.g. Safety rating"
                value={r.label}
                maxLength={40}
                onChange={(e) => edit(r.key, { label: e.target.value })}
                className={cn(input, "h-8 text-xs")}
              />
            </span>
            <button
              type="button"
              aria-label={`Remove highlight ${i + 1}`}
              onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
              className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border bg-background text-muted-foreground shadow-sm transition-opacity hover:border-destructive/40 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
        {rows.length < MAX_HIGHLIGHTS ? (
          <li className={cn(rows.length ? "" : "sm:col-span-2")}>
            <button
              type="button"
              id={rows.length ? undefined : id}
              onClick={() => {
                const key = newKey();
                focusKey.current = key;
                onChange([...rows, { label: "", value: "", key }]);
              }}
              className="flex size-full min-h-[5.5rem] flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add highlight
              {rows.length ? null : (
                <span className="text-xs font-normal">
                  None: the models box takes the full width
                </span>
              )}
            </button>
          </li>
        ) : null}
      </ol>
      <p className="text-xs text-muted-foreground">
        Under 40 characters each. Click a tile's icon to choose another; Auto
        picks one from the label. Tiles without a value are left off the slide.
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

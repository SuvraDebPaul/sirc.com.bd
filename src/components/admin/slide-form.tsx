// src/components/admin/slide-form.tsx
// Add or edit a slide of the home page: a product range with its photo, the models it
// covers, a few highlights and a price. A small copy of the home page follows the form.
"use client";

import { useState } from "react";
import {
  discardSlideImages,
  getSlideImageTicket,
  saveSlide,
} from "@/lib/admin/slide-actions";
import type { SlideForEdit, SlidePage } from "@/lib/admin/slides";
import { formatPrice, formatPriceRange, plural } from "@/lib/catalog/format";
import type { HeroHighlight, HeroSlide } from "@/lib/catalog/hero";
import { modelSlots } from "@/lib/catalog/hero-slots";
import { slideGaps } from "@/lib/content/gaps";
import {
  ContentForm,
  CoverSection,
  NameSection,
  useContentForm,
} from "./content-form";
import { Field } from "./content-form-parts";
import { HighlightRows } from "./highlight-rows";
import { ModelPicks } from "./model-picks";
import { homeWords } from "./page-words";
import { AmountInput, FormSection } from "./purchase-parts";
import { SlidePreview } from "./slide-preview";
import { input } from "./styles";

const MAX_HIGHLIGHTS = 6;

export function SlideForm({
  slide,
  pages,
  place,
  maxModels,
}: {
  /** Leave out to add one. */
  slide?: SlideForEdit;
  pages: SlidePage[];
  /** Its place in the slider, from 0. */
  place: { index: number; total: number };
  maxModels: number;
}) {
  const c = useContentForm({
    page: slide,
    start: { name: slide?.title, summary: slide?.text },
    save: saveSlide,
    discard: discardSlideImages,
    ticket: getSlideImageTicket,
  });
  const { id, errors, touch } = c;
  const [tagline, setTagline] = useState(slide?.tagline ?? "");
  const [models, setModels] = useState(slide?.models ?? []);
  const [rows, setRows] = useState<HeroHighlight[]>(slide?.highlights ?? []);
  const [low, setLow] = useState(slide?.priceMin ?? 0);
  const [high, setHigh] = useState(slide?.priceMax ?? 0);
  const [href, setHref] = useState(slide?.linkHref ?? "");

  const highlights = rows
    .map((r) => ({ ...r, label: r.label.trim(), value: r.value.trim() }))
    .filter((r) => r.label || r.value);
  const live = models.filter((m) => m.live);
  const page = pages.find((p) => p.href === href);
  const total = Math.max(page?.count ?? 0, live.length);
  // The home page leaves highlights without a value out
  const tiles = highlights.filter((h) => h.value);
  const slots = modelSlots({
    models: live.length,
    total,
    href,
    highlights: tiles.length,
  });
  const ranged = low > 0 && high > low;

  const seen: HeroSlide = {
    id: slide?.id ?? "new",
    title: c.name.trim() || "Title",
    text: c.summary.trim() || "A sentence or two about the range.",
    tagline: tagline.trim(),
    priceMin: low || null,
    priceMax: ranged ? high : null,
    image: c.cover,
    highlights: tiles,
    href,
    models: live.map((m) => ({
      slug: m.id,
      label: m.label,
      name: m.name,
      brand: m.brand,
      image: m.image,
    })),
    total,
  };

  return (
    <ContentForm
      c={c}
      label="Slide"
      fresh="New slide"
      words={homeWords}
      rows={[
        c.published && {
          label: "Place",
          value: `${place.index + 1} of ${place.total}`,
        },
        {
          label: "Models",
          value: !live.length
            ? "None"
            : slots.shown < live.length
              ? `${live.length}, first ${slots.shown} shown`
              : live.length,
        },
        {
          label: "Highlights",
          value: `${tiles.length} of ${MAX_HIGHLIGHTS}`,
        },
        {
          label: "Price",
          value: low
            ? ranged
              ? formatPriceRange(low, high)
              : `From ${formatPrice(low)}`
            : "On request",
        },
        { label: "Opens", value: page?.label ?? (href || "Nothing") },
      ]}
      gaps={slideGaps({
        text: c.summary,
        tagline,
        photo: c.cover,
        models: live.length,
        highlights: tiles.length,
        link: href,
      })}
    >
      <div className="flex flex-col gap-5">
        {/* Last on a phone, where it would push the form out of view */}
        <div className="max-sm:order-last">
          <SlidePreview slide={seen} place={place} />
        </div>

        <NameSection
          c={c}
          title="The range"
          name={{ field: "title", label: "Title", max: 60 }}
          summary={{
            field: "text",
            label: "Text",
            max: 220,
            hint: "One or two sentences under the title.",
          }}
        >
          <Field
            id={id("tagline")}
            label="Line above the title"
            error={errors.tagline}
            hint="A few words in small letters, for example “Measure current without breaking the circuit”."
          >
            <input
              id={id("tagline")}
              name="tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              maxLength={80}
              autoComplete="off"
              aria-invalid={Boolean(errors.tagline)}
              className={input}
            />
          </Field>
        </NameSection>

        <CoverSection
          c={c}
          whole
          title="Photo"
          where="Several instruments of the range together."
        />

        <FormSection title="Page and price">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field
                id={id("linkHref")}
                label="Page it opens"
                error={errors.linkHref}
                hint={
                  page
                    ? `${plural(page.count, "product")} on that page. The photo and “View all” open it.`
                    : "The category the slide is about. The photo and “View all” open it."
                }
              >
                <select
                  id={id("linkHref")}
                  name="linkHref"
                  value={href}
                  onChange={(e) => setHref(e.target.value)}
                  aria-invalid={Boolean(errors.linkHref)}
                  className={input}
                >
                  <option value="">None</option>
                  {/* A page that isn't a category stays chosen */}
                  {href && !page ? <option value={href}>{href}</option> : null}
                  {[...new Set(pages.map((p) => p.group))].map((group) => (
                    <optgroup key={group} label={group}>
                      {pages
                        .filter((p) => p.group === group)
                        .map((p) => (
                          <option key={p.href} value={p.href}>
                            {p.label}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
            </div>
            {(
              [
                ["priceMin", "Price from (৳)", low, setLow],
                ["priceMax", "Price up to (৳)", high, setHigh],
              ] as const
            ).map(([field, label, value, set]) => (
              <Field
                key={field}
                id={id(field)}
                label={label}
                error={errors[field]}
              >
                <input type="hidden" name={field} value={value || ""} />
                <AmountInput
                  id={id(field)}
                  decimals={0}
                  value={value}
                  onChange={set}
                  placeholder={field === "priceMin" ? "On request" : "None"}
                  aria-invalid={Boolean(errors[field])}
                  className="text-left"
                />
              </Field>
            ))}
            <p className="text-xs text-muted-foreground sm:col-span-2">
              {low
                ? ranged
                  ? `The slide says “Price range: ${formatPrice(low)} to ${formatPrice(high)}”.`
                  : `The slide says “Starting from ${formatPrice(low)}”.`
                : "The slide says “Price: On request”."}
            </p>
          </div>
        </FormSection>

        <FormSection
          title="Models"
          description="The products of this range, best sellers first."
        >
          <div
            id={id("productIds")}
            data-invalid={errors.productIds ? true : undefined}
          >
            <input
              type="hidden"
              name="productIds"
              value={JSON.stringify(models.map((m) => m.id))}
            />
            <ModelPicks
              models={models}
              max={maxModels}
              shown={slots.shown}
              page={page}
              onChange={(next) => {
                setModels(next);
                touch();
              }}
            />
            {errors.productIds ? (
              <p className="mt-3 text-sm text-destructive">
                {errors.productIds}
              </p>
            ) : null}
          </div>
        </FormSection>

        <FormSection
          title="Highlights"
          description="Figures the whole range is known for."
        >
          <div
            id={id("highlights")}
            data-invalid={errors.highlights ? true : undefined}
          >
            <input
              type="hidden"
              name="highlights"
              value={JSON.stringify(highlights)}
            />
            <HighlightRows
              initial={slide?.highlights ?? []}
              max={MAX_HIGHLIGHTS}
              onChange={(next) => {
                setRows(next);
                touch();
              }}
            />
            {errors.highlights ? (
              <p className="mt-3 text-sm text-destructive">
                {errors.highlights}
              </p>
            ) : null}
          </div>
        </FormSection>
      </div>
    </ContentForm>
  );
}

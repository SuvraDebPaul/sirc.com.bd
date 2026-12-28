// src/components/admin/industry-form.tsx
// Write or edit an industry: its page (/industries/[slug]) and its place in the Industries
// menu.
"use client";

import { useState } from "react";
import type {
  IndustryForEdit,
  IndustryFormOptions,
} from "@/lib/admin/industries";
import {
  discardIndustryImages,
  getIndustryImageTicket,
  saveIndustry,
} from "@/lib/admin/industry-actions";
import { industryGaps } from "@/lib/content/gaps";
import {
  AddressField,
  ContentForm,
  CoverSection,
  GuideField,
  LinkPicks,
  NameSection,
  PairSection,
  TextSection,
  useContentForm,
} from "./content-form";
import { Field } from "./content-form-parts";
import { IconPicker } from "./icon-picker";
import { InstrumentPicks } from "./instrument-picks";
import { FormSection } from "./purchase-parts";
import { input } from "./styles";

const two = "grid gap-4 sm:grid-cols-2";

export function IndustryForm({
  industry,
  options,
}: {
  /** Leave out to add one. */
  industry?: IndustryForEdit;
  options: IndustryFormOptions;
}) {
  const c = useContentForm({
    page: industry,
    start: {
      name: industry?.name,
      summary: industry?.summary,
      text: industry?.intro,
    },
    save: saveIndustry,
    discard: discardIndustryImages,
    ticket: getIndustryImageTicket,
  });
  const { id, errors } = c;
  const [needs, setNeeds] = useState(industry?.needs ?? []);
  const [instruments, setInstruments] = useState(industry?.products ?? []);
  const [areas, setAreas] = useState(industry?.solutions ?? []);
  const [services, setServices] = useState(industry?.services ?? []);
  const [guide, setGuide] = useState(industry?.storyPost ?? "");
  const [card, setCard] = useState(industry?.highlightHref ?? "");
  const named = needs.filter((n) => n.title.trim()).length;

  // Where the coloured card in the menu can lead
  const targets = [
    {
      label: "Solution areas",
      pages: options.solutions.map((s) => ({
        href: `/solutions/${s.slug}`,
        name: s.name,
        note: s.published ? "" : " (draft)",
      })),
    },
    {
      label: "Services",
      pages: options.services.map((s) => ({
        href: `/services/${s.slug}`,
        name: s.name,
        note: s.published ? "" : " (draft)",
      })),
    },
    ...options.categories.map((g) => ({
      label: g.name,
      pages: [
        { href: `/category/${g.slug}`, name: g.name, note: " (all)" },
        ...g.children.map((s) => ({
          href: `/category/${g.slug}/${s.slug}`,
          name: s.name,
          note: "",
        })),
      ],
    })),
  ];
  const target = targets.flatMap((t) => t.pages).find((p) => p.href === card);

  return (
    <ContentForm
      c={c}
      label="Industry"
      fresh="New industry"
      rows={[
        { label: "Where we help", value: named || "None" },
        { label: "Instrument links", value: instruments.length || "None" },
        { label: "Solution areas", value: areas.length || "None" },
        { label: "Services", value: services.length || "None" },
      ]}
      gaps={industryGaps({
        summary: c.summary,
        text: c.facts.written,
        needs: named,
        instruments: instruments.length,
        areas: areas.length,
        services: services.length,
        cover: c.cover,
        guide: options.posts.some((p) => p.slug === guide && p.published),
      })}
    >
      <NameSection
        c={c}
        title="Industry"
        name={{ field: "name", label: "Name", max: 80 }}
        summary={{
          field: "summary",
          max: 240,
          hint: "One sentence under the title, in the Industries menu and in Google.",
        }}
      />

      <PairSection
        c={c}
        field="needs"
        title="Where we help"
        description="Cards on the page, in this order."
        value={JSON.stringify(needs)}
        word="card"
        name={{
          label: "Card title",
          placeholder: "Title, e.g. Earthing systems",
          max: 80,
        }}
        text={{
          label: "Card text",
          placeholder: "How you help, in a sentence or two",
          max: 400,
        }}
        max={12}
        initial={needs}
        onChange={setNeeds}
        hint="A list you copied can be pasted into an empty title: each line becomes a card."
      />

      <div id={id("products")}>
        <FormSection
          title="Instruments"
          description="Linked in the menu and on the page, in this order. The first one also gives the menu its picture."
        >
          <InstrumentPicks
            field="products"
            groups={options.categories}
            chosen={instruments}
            onChange={(refs) => {
              setInstruments(refs);
              c.touch();
            }}
          />
        </FormSection>
      </div>

      <TextSection
        c={c}
        field="intro"
        title="Introduction"
        description="A few paragraphs on what this industry measures and why. Photos are optional."
        label="Introduction text"
      />
      <CoverSection
        c={c}
        where="On the industry cards, at the top of the page and in shared links."
      />

      <FormSection
        title="Links to the rest of the website"
        description="Where a reader can go on from this page."
      >
        <div className="grid gap-5">
          <LinkPicks
            c={c}
            field="solutions"
            label="Solution areas"
            hint="On the page, and below the instruments in the menu."
            options={options.solutions}
            chosen={areas}
            onChange={setAreas}
          />
          <LinkPicks
            c={c}
            field="services"
            label="Services"
            options={options.services}
            chosen={services}
            onChange={setServices}
          />
          <GuideField
            c={c}
            posts={options.posts}
            value={guide}
            onChange={setGuide}
          />
        </div>
      </FormSection>

      <FormSection title="In the Industries menu">
        <div className="grid gap-4">
          <Field
            id={id("highlightHref")}
            label="Coloured card"
            error={errors.highlightHref}
            hint="Beside the instruments. Choose the page it leads to."
          >
            <select
              id={id("highlightHref")}
              name="highlightHref"
              value={card}
              onChange={(e) => setCard(e.target.value)}
              aria-invalid={Boolean(errors.highlightHref)}
              className={input}
            >
              <option value="">Calibration and testing</option>
              {targets.map((t) => (
                <optgroup key={t.label} label={t.label}>
                  {t.pages.map((p) => (
                    <option key={p.href} value={p.href}>
                      {p.name}
                      {p.note}
                    </option>
                  ))}
                </optgroup>
              ))}
              {card && !target ? (
                <option value={card}>{card} (no longer there)</option>
              ) : null}
            </select>
          </Field>
          {card ? (
            <div className={two}>
              <Field
                id={id("highlightTitle")}
                label="Title on the card"
                error={errors.highlightTitle}
                hint="Leave empty for the name of the page."
              >
                <input
                  id={id("highlightTitle")}
                  name="highlightTitle"
                  defaultValue={industry?.highlightTitle ?? ""}
                  placeholder={target?.name}
                  maxLength={60}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.highlightTitle)}
                  className={input}
                />
              </Field>
              <Field
                id={id("highlightText")}
                label="Text on the card"
                error={errors.highlightText}
                hint="A few words, e.g. Testing for substations and HT/LT panels"
              >
                <input
                  id={id("highlightText")}
                  name="highlightText"
                  defaultValue={industry?.highlightText ?? ""}
                  maxLength={80}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.highlightText)}
                  className={input}
                />
              </Field>
            </div>
          ) : null}
          <IconPicker
            label={id("icon")}
            initial={industry?.icon ?? null}
            error={errors.icon}
            hint="Beside its name in the menu. Auto shows a factory."
          />
          <AddressField
            c={c}
            base="/industries/"
            warning="Changing it breaks links people have shared."
          />
        </div>
      </FormSection>
    </ContentForm>
  );
}

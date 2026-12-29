// src/components/admin/website/solution-form.tsx
// Write or edit a solution area: its page (/solutions/[slug]) and its place in the Solutions
// menu. A draft stays off both until it's published; the card on the right tells what's still
// missing.
"use client";

import { useState } from "react";
import { SelectField, TextField } from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import { IconPicker } from "@/components/admin/shared/forms/icon-picker";
import { pairOf } from "@/components/admin/shared/forms/pair-rows";
import { joinServiceLine } from "@/config/menus/solutions-menu";
import {
  discardSolutionImages,
  getSolutionImageTicket,
  saveSolution,
} from "@/lib/admin/website/solution-actions";
import type {
  SolutionForEdit,
  SolutionFormOptions,
} from "@/lib/admin/website/solutions";
import { solutionGaps } from "@/lib/content/gaps";
import {
  AddressField,
  ContentForm,
  CoverSection,
  GuideField,
  LinesField,
  LinkPicks,
  linesOf,
  NameSection,
  PairSection,
  TextSection,
  useContentForm,
} from "./content-form";

const two = "grid gap-4 sm:grid-cols-2";

export function SolutionForm({
  solution,
  options,
}: {
  /** Leave out to add one. */
  solution?: SolutionForEdit;
  options: SolutionFormOptions;
}) {
  const c = useContentForm({
    page: solution,
    start: {
      name: solution?.name,
      summary: solution?.summary,
      text: solution?.intro,
    },
    save: saveSolution,
    discard: discardSolutionImages,
    ticket: getSolutionImageTicket,
  });
  const { id, errors, facts } = c;
  const [jobs, setJobs] = useState(() => solution?.services.map(pairOf) ?? []);
  const [outcomes, setOutcomes] = useState(solution?.outcomes.join("\n") ?? "");
  const [instruments, setInstruments] = useState(
    solution?.productCategories ?? [],
  );
  const [guide, setGuide] = useState(solution?.storyPost ?? "");
  const named = jobs.filter((j) => j.title.trim());
  const points = linesOf(outcomes);

  return (
    <ContentForm
      c={c}
      label="Solution area"
      fresh="New area"
      rows={[
        { label: "Jobs", value: named.length || "None" },
        { label: "What the customer receives", value: points || "None" },
        { label: "Instrument links", value: instruments.length || "None" },
        { label: "Photos in the text", value: facts.photos.length || "None" },
      ]}
      gaps={solutionGaps({
        summary: c.summary,
        text: facts.written,
        jobs: named.length,
        outcomes: points,
        cover: c.cover,
        instruments: instruments.length,
        guide: options.posts.some((p) => p.slug === guide && p.published),
      })}
    >
      <NameSection
        c={c}
        title="Solution area"
        name={{ field: "name", label: "Name", max: 80 }}
        summary={{
          field: "summary",
          max: 240,
          hint: "One sentence under the title, on the solution cards and in Google.",
        }}
      />

      <PairSection
        c={c}
        field="services"
        title="What we do"
        description="The menu lists the names; the page also shows the explanations."
        value={named.map((j) => joinServiceLine(j.title, j.body)).join("\n")}
        word="job"
        name={{
          label: "Job name",
          placeholder: "Name, e.g. Relay testing",
          max: 80,
        }}
        text={{
          label: "Job explanation",
          placeholder: "What it's for, in one sentence",
          max: 175,
        }}
        max={30}
        initial={jobs}
        onChange={setJobs}
        hint="A list you copied can be pasted into an empty name: each line becomes a job."
      />

      <FormSection title="What the customer receives">
        <LinesField
          c={c}
          field="outcomes"
          label="Points, one on each line"
          example="Commissioning records ready for handover"
          max={12}
          rows={4}
          value={outcomes}
          onChange={setOutcomes}
        />
      </FormSection>

      <TextSection
        c={c}
        field="intro"
        title="Introduction"
        description="A few paragraphs on the problem you solve and how you work. Photos are optional."
        label="Introduction text"
      />
      <CoverSection
        c={c}
        where="On the solution cards, at the top of the page and in shared links."
      />

      <FormSection
        title="Links to the rest of the website"
        description="Where a reader can go on from this page."
      >
        <div className="grid gap-5">
          <LinkPicks
            c={c}
            field="productCategories"
            label="Instruments used for this work"
            options={options.categories}
            chosen={instruments}
            onChange={setInstruments}
          />
          <div className={two}>
            <GuideField
              c={c}
              posts={options.posts}
              value={guide}
              onChange={setGuide}
            />
            <SelectField
              id={id("coreService")}
              label="Service page"
              error={errors.coreService}
              hint="Linked at the bottom of the page."
              name="coreService"
              defaultValue={solution?.coreService ?? ""}
            >
              <option value="">None</option>
              {options.services.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.title}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
      </FormSection>

      <FormSection title="In the Solutions menu">
        <div className="grid gap-4">
          <div className={two}>
            <SelectField
              id={id("highlightCategory")}
              label="Coloured card"
              hint="Beside the list of jobs."
              name="highlightCategory"
              defaultValue={solution?.highlightCategory ?? ""}
            >
              <option value="">Book an on-site inspection</option>
              {options.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </SelectField>
            <TextField
              id={id("highlightText")}
              label="Text on the card"
              error={errors.highlightText}
              hint="A few words, e.g. Cable fault locators and route tracers"
              name="highlightText"
              defaultValue={solution?.highlightText ?? ""}
              maxLength={80}
              autoComplete="off"
            />
          </div>
          <IconPicker
            label={id("icon")}
            initial={solution?.icon ?? null}
            error={errors.icon}
            hint="Beside its name in the menu. Auto shows a wrench."
          />
          <AddressField
            c={c}
            base="/solutions/"
            warning="Changing it breaks links people have shared; links on your own pages are updated."
          />
        </div>
      </FormSection>
    </ContentForm>
  );
}

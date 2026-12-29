// src/components/admin/website/service-form.tsx
// Write or edit a service: its page (/services/[slug]) and its card on the Solutions, About
// and industry pages.
"use client";

import { useState } from "react";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import { IconPicker } from "@/components/admin/shared/forms/icon-picker";
import { questionsIn } from "@/components/admin/shared/forms/pair-rows";
import {
  discardServiceImages,
  getServiceImageTicket,
  saveService,
} from "@/lib/admin/website/service-actions";
import type {
  ServiceForEdit,
  ServiceFormOptions,
} from "@/lib/admin/website/services";
import { serviceGaps } from "@/lib/content/gaps";
import {
  AddressField,
  ContentForm,
  CoverSection,
  LinesField,
  LinkPicks,
  linesOf,
  NameSection,
  PairSection,
  TextSection,
  useContentForm,
} from "./content-form";

export function ServiceForm({
  service,
  options,
}: {
  /** Leave out to add one. */
  service?: ServiceForEdit;
  options: ServiceFormOptions;
}) {
  const c = useContentForm({
    page: service,
    start: {
      name: service?.title,
      summary: service?.summary,
      text: service?.overview,
    },
    save: saveService,
    discard: discardServiceImages,
    ticket: getServiceImageTicket,
  });
  const [scope, setScope] = useState(service?.scope.join("\n") ?? "");
  const [receives, setReceives] = useState(
    service?.deliverables.join("\n") ?? "",
  );
  const [steps, setSteps] = useState(service?.process ?? []);
  const [questions, setQuestions] = useState(service?.faqs ?? []);
  const [instruments, setInstruments] = useState(
    service?.productCategories ?? [],
  );
  const [areas, setAreas] = useState(service?.solutions ?? []);
  const count = {
    scope: linesOf(scope),
    receives: linesOf(receives),
    steps: steps.filter((s) => s.title.trim()).length,
    questions: questions.filter((q) => q.title.trim()).length,
  };

  return (
    <ContentForm
      c={c}
      label="Service"
      fresh="New service"
      rows={[
        { label: "In the scope", value: count.scope || "None" },
        {
          label: "What the customer receives",
          value: count.receives || "None",
        },
        { label: "Steps", value: count.steps || "None" },
        { label: "Questions answered", value: count.questions || "None" },
      ]}
      gaps={serviceGaps({
        summary: c.summary,
        text: c.facts.written,
        scope: count.scope,
        receives: count.receives,
        steps: count.steps,
        questions: count.questions,
        cover: c.cover,
        instruments: instruments.length,
        areas: areas.length,
      })}
    >
      <NameSection
        c={c}
        title="Service"
        name={{ field: "title", label: "Name", max: 80 }}
        summary={{
          field: "summary",
          max: 240,
          hint: "One sentence under the title, on the service cards and in Google.",
        }}
      />

      <FormSection
        title="Scope and results"
        description="Two short lists beside each other on the page. One point on each line."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <LinesField
            c={c}
            field="scope"
            label="Scope"
            example="Pressure gauges and transmitters"
            max={20}
            rows={6}
            value={scope}
            onChange={setScope}
          />
          <LinesField
            c={c}
            field="deliverables"
            label="What the customer receives"
            example="Calibration certificate with results"
            max={12}
            rows={6}
            value={receives}
            onChange={setReceives}
          />
        </div>
      </FormSection>

      <PairSection
        c={c}
        field="process"
        title="How it works"
        description="The steps in order. The page numbers them."
        value={JSON.stringify(steps)}
        word="step"
        name={{
          label: "Step name",
          placeholder: "Name, e.g. Tell us what you have",
          max: 160,
        }}
        text={{
          label: "Step explanation",
          placeholder: "What happens in this step",
          max: 1200,
        }}
        numbered
        max={12}
        initial={steps}
        onChange={setSteps}
        hint="A list you copied can be pasted into an empty name: each line becomes a step."
      />

      <PairSection
        c={c}
        field="faqs"
        title="Questions"
        description="What customers ask, with short answers. Google can show them too."
        value={JSON.stringify(questions)}
        word="question"
        name={{
          label: "Question",
          placeholder: "Question, e.g. How long does it take?",
          max: 160,
        }}
        text={{ label: "Answer", placeholder: "Answer", max: 1200 }}
        under
        read={questionsIn}
        max={20}
        initial={questions}
        onChange={setQuestions}
        hint="Questions you copied together with their answers can be pasted into an empty question."
      />

      <TextSection
        c={c}
        field="overview"
        title="Overview"
        description="A few paragraphs on what the service covers, where it's done and how long it takes. Photos are optional."
        label="Overview text"
      />
      <CoverSection
        c={c}
        where="On the service cards, at the top of the page and in shared links."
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
          <LinkPicks
            c={c}
            field="solutions"
            label="Solution areas"
            options={options.solutions}
            chosen={areas}
            onChange={setAreas}
          />
        </div>
      </FormSection>

      <FormSection title="On the website">
        <div className="grid gap-4">
          <IconPicker
            label={c.id("icon")}
            initial={service?.icon ?? null}
            error={c.errors.icon}
            hint="On the service cards. Auto shows a wrench."
          />
          <AddressField
            c={c}
            base="/services/"
            warning="Changing it breaks links people have shared; links on your own pages are updated."
          />
        </div>
      </FormSection>
    </ContentForm>
  );
}

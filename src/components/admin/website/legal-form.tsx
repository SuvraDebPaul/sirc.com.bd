// src/components/admin/website/legal-form.tsx
// Edit a policy (/privacy, /terms, /returns). There are no drafts: a save is on the website
// right away.
"use client";

import { useState } from "react";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import type { PolicyForEdit } from "@/lib/admin/website/legal";
import { savePolicy } from "@/lib/admin/website/legal-actions";
import { policyGaps } from "@/lib/content/gaps";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  ContentForm,
  NameSection,
  pickButton,
  pickedButton,
  TextSection,
  useContentForm,
} from "./content-form";
import { policyWords } from "./page-words";

export function LegalForm({ policy }: { policy: PolicyForEdit }) {
  const { slug, title, summary, body, day, today, version } = policy;
  const c = useContentForm({
    page: {
      id: slug,
      slug,
      status: day ? "PUBLISHED" : "DRAFT",
      updatedAt: version,
    },
    start: { name: title, summary, text: body },
    save: savePolicy,
  });
  const [date, setDate] = useState<"today" | "keep">("today");
  const { facts } = c;
  // Nothing to choose when it was already changed today
  const choice = day && day !== today ? day : null;

  return (
    <ContentForm
      c={c}
      label="Policy"
      fresh="New policy"
      words={policyWords}
      drafts={false}
      rows={[
        { label: "Web address", value: `sirc.com.bd/${slug}` },
        {
          label: "Reading time",
          value: facts.written ? `${facts.minutes} min` : "None",
        },
        {
          label: "Date after saving",
          value: formatDay(choice && date === "keep" ? choice : today),
        },
      ]}
      gaps={policyGaps({ summary: c.summary, text: facts.written })}
    >
      <NameSection
        c={c}
        title="Policy"
        name={{ field: "title", label: "Title", max: 80 }}
        summary={{
          field: "summary",
          max: 240,
          hint: "One sentence under the title and in Google.",
        }}
      />
      <TextSection
        c={c}
        photos={false}
        field="body"
        title="Text"
        description="A heading for each subject makes it easy to look something up."
        label="Policy text"
        hint="Your phone number, email address and company name follow below the text by themselves. They come from Settings."
      />
      {choice ? (
        <FormSection
          title="Date on the page"
          description="Customers see when the policy was last changed."
        >
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Date on the page</legend>
            {(
              [
                ["today", `Today, ${formatDay(today)}`],
                ["keep", `Keep ${formatDay(choice)}`],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={cn(
                  pickButton,
                  "has-focus-visible:ring-4 has-focus-visible:ring-primary/15",
                  date === value && pickedButton,
                )}
              >
                <input
                  type="radio"
                  name="date"
                  value={value}
                  checked={date === value}
                  onChange={() => setDate(value)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </fieldset>
          <p className="mt-2 text-xs text-muted-foreground">
            Keep the date for a small correction, such as a typing mistake.
          </p>
        </FormSection>
      ) : null}
    </ContentForm>
  );
}

// src/components/admin/activity-form.tsx
// Write or edit a field activity: its page (/activities/[slug]), its card on the Activities
// page and its row in the Resources menu.
"use client";

import { useState } from "react";
import type {
  ActivityForEdit,
  ActivityFormOptions,
} from "@/lib/admin/activities";
import {
  discardActivityImages,
  getActivityImageTicket,
  saveActivity,
} from "@/lib/admin/activity-actions";
import { activityGaps } from "@/lib/content/gaps";
import {
  AddressField,
  ChoiceField,
  ContentForm,
  CoverSection,
  NameSection,
  TextSection,
  useContentForm,
} from "./content-form";
import { Field } from "./content-form-parts";
import { FormSection } from "./purchase-parts";
import { input } from "./styles";

export function ActivityForm({
  activity,
  options,
}: {
  /** Leave out to add one. */
  activity?: ActivityForEdit;
  options: ActivityFormOptions;
}) {
  const c = useContentForm({
    page: activity,
    start: {
      name: activity?.title,
      summary: activity?.summary,
      text: activity?.body,
    },
    save: saveActivity,
    discard: discardActivityImages,
    ticket: getActivityImageTicket,
  });
  const { id, errors, facts } = c;
  const { targets, kinds } = options;
  const [kind, setKind] = useState(activity?.kind ?? "");
  // A page that was deleted since can't be chosen any more
  const [link, setLink] = useState(
    targets.find((t) => t.href === activity?.relatedHref)?.href ?? "",
  );
  const target = targets.find((t) => t.href === link);

  return (
    <ContentForm
      c={c}
      label="Activity"
      fresh="New activity"
      rows={[
        {
          label: "Reading time",
          value: facts.written ? `${facts.minutes} min` : "None",
        },
        { label: "Photos in the text", value: facts.photos.length || "None" },
        { label: "Product links", value: facts.products || "None" },
        { label: "Leads to", value: target?.name ?? "None" },
      ]}
      gaps={activityGaps({
        summary: c.summary,
        text: facts.written,
        kind,
        cover: c.cover,
        link,
      })}
    >
      <NameSection
        c={c}
        title="Activity"
        name={{ field: "title", label: "Title", max: 100 }}
        summary={{
          field: "summary",
          max: 240,
          hint: "One sentence under the title, on the activity cards and in Google.",
        }}
      />
      <TextSection
        c={c}
        field="body"
        title="What the job involves"
        description="What you test, how the day runs and what the customer receives."
        label="Activity text"
        hint="Photos from the job help. Name a customer only with their permission."
      />
      <CoverSection
        c={c}
        where="On the activity cards, in the Resources menu, at the top of the page and in shared links."
      />

      <FormSection title="On the website">
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField
              c={c}
              field="kind"
              label="Kind of work"
              options={kinds}
              value={kind}
              onChange={setKind}
              add="New kind"
              example="Field testing"
              none="None"
              hint="Above the title and in the Resources menu."
            />
            <Field
              id={id("relatedHref")}
              label="Learn more link"
              error={errors.relatedHref}
              hint={
                target?.published === false
                  ? "Shown once that page is on the website."
                  : "At the end of the page, with the instruments of that service or solution area."
              }
            >
              <select
                id={id("relatedHref")}
                name="relatedHref"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                aria-invalid={Boolean(errors.relatedHref)}
                className={input}
              >
                <option value="">None</option>
                {(["Services", "Solution areas"] as const).map((group) => (
                  <optgroup key={group} label={group}>
                    {targets
                      .filter((t) => t.group === group)
                      .map((t) => (
                        <option key={t.href} value={t.href}>
                          {t.name}
                          {t.published ? "" : " (draft)"}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </Field>
          </div>
          <AddressField
            c={c}
            base="/activities/"
            max={100}
            warning="Changing it breaks links people have shared."
          />
        </div>
      </FormSection>
    </ContentForm>
  );
}

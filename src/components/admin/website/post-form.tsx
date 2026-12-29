// src/components/admin/website/post-form.tsx
// Write or edit an article. A draft stays off the website until it's published; the card on
// the right tells what the text brings along and what's still missing.
"use client";

import { useState } from "react";
import { TextField } from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  discardPostImages,
  getPostImageTicket,
  savePost,
} from "@/lib/admin/website/post-actions";
import type { PostForEdit } from "@/lib/admin/website/posts";
import { postGaps } from "@/lib/content/gaps";
import {
  AddressField,
  ChoiceField,
  ContentForm,
  CoverSection,
  NameSection,
  TextSection,
  useContentForm,
} from "./content-form";

const two = "grid gap-4 sm:grid-cols-2";

export function PostForm({
  post,
  categories,
}: {
  /** Leave out to write a new one. */
  post?: PostForEdit;
  /** Those in use already. */
  categories: string[];
}) {
  const c = useContentForm({
    page: post,
    start: { name: post?.title, summary: post?.excerpt, text: post?.body },
    save: savePost,
    discard: discardPostImages,
    ticket: getPostImageTicket,
  });
  const { id, errors, facts } = c;
  const [category, setCategory] = useState(post?.category ?? "");

  return (
    <ContentForm
      c={c}
      label="Article"
      fresh="New article"
      rows={[
        {
          label: "Reading time",
          value: facts.written ? `${facts.minutes} min` : "None",
        },
        { label: "Photos in the text", value: facts.photos.length || "None" },
        { label: "Product links", value: facts.products || "None" },
        { label: "Questions answered", value: facts.questions || "None" },
      ]}
      gaps={postGaps({
        summary: c.summary,
        text: facts.written,
        cover: c.cover,
        productLinks: facts.products,
      })}
    >
      <NameSection
        c={c}
        title="Article"
        name={{ field: "title", label: "Title", max: 160 }}
        summary={{
          field: "excerpt",
          max: 300,
          hint: "One or two sentences for the blog list, Google and shared links.",
        }}
      />
      <TextSection
        c={c}
        field="body"
        title="Text"
        description="Select words and press the link button to link them, for example to a product."
        label="Article text"
        hint="Under a heading like “Common questions”, each sub-heading is a question and the text below it the answer. Click a photo to describe it."
      />
      <CoverSection
        c={c}
        where="On the blog list, at the top of the article and in shared links."
      />

      <FormSection title="Details">
        <div className="grid gap-4">
          <div className={two}>
            <ChoiceField
              c={c}
              field="category"
              label="Category"
              options={categories}
              value={category}
              onChange={setCategory}
              add="New category"
              example="Calibration"
              none="Choose one"
            />
            <TextField
              id={id("tags")}
              label="Tags"
              error={errors.tags}
              hint="With commas between them, e.g. Calibration, Multimeters"
              name="tags"
              defaultValue={post?.tags.join(", ") ?? ""}
              maxLength={400}
              autoComplete="off"
            />
          </div>
          <div className={two}>
            <TextField
              id={id("author")}
              label="Author"
              error={errors.author}
              name="author"
              defaultValue={post?.author ?? "SIRC Engineering"}
              maxLength={80}
              autoComplete="off"
            />
            <TextField
              id={id("publishedAt")}
              label="Date shown"
              error={errors.publishedAt}
              hint="Leave empty for the day it's published."
              name="publishedAt"
              type="date"
              defaultValue={post?.publishedAt ?? ""}
            />
          </div>
          <AddressField
            c={c}
            base="/blog/"
            max={100}
            warning="Changing it breaks links people have shared."
          />
        </div>
      </FormSection>
    </ContentForm>
  );
}

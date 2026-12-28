// src/components/admin/post-form.tsx
// Write or edit an article. A draft stays off the website until it's published; the card on
// the right tells what the text brings along and what's still missing.
"use client";

import { useState } from "react";
import {
  discardPostImages,
  getPostImageTicket,
  savePost,
} from "@/lib/admin/post-actions";
import type { PostForEdit } from "@/lib/admin/posts";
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
import { Field } from "./content-form-parts";
import { FormSection } from "./purchase-parts";
import { input } from "./styles";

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
            <Field
              id={id("tags")}
              label="Tags"
              error={errors.tags}
              hint="With commas between them, e.g. Calibration, Multimeters"
            >
              <input
                id={id("tags")}
                name="tags"
                defaultValue={post?.tags.join(", ") ?? ""}
                maxLength={400}
                autoComplete="off"
                aria-invalid={Boolean(errors.tags)}
                className={input}
              />
            </Field>
          </div>
          <div className={two}>
            <Field id={id("author")} label="Author" error={errors.author}>
              <input
                id={id("author")}
                name="author"
                defaultValue={post?.author ?? "SIRC Engineering"}
                maxLength={80}
                autoComplete="off"
                aria-invalid={Boolean(errors.author)}
                className={input}
              />
            </Field>
            <Field
              id={id("publishedAt")}
              label="Date shown"
              error={errors.publishedAt}
              hint="Leave empty for the day it's published."
            >
              <input
                id={id("publishedAt")}
                name="publishedAt"
                type="date"
                defaultValue={post?.publishedAt ?? ""}
                aria-invalid={Boolean(errors.publishedAt)}
                className={input}
              />
            </Field>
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

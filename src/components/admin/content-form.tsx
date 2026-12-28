// src/components/admin/content-form.tsx
// What the forms of the website's pages share (articles, solution areas, services,
// industries, activities, albums, slides, policies): the web address that follows the name, the photos uploaded, saving and
// publishing, and the sections that are the same in each.
"use client";

import {
  type ComponentProps,
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useState,
} from "react";
import { toSlug } from "@/config/site";
import type { ContentFormState } from "@/lib/admin/content-schema";
import type { Gap } from "@/lib/content/gaps";
import {
  emptyDoc,
  imagesOf,
  isEmptyDoc,
  linkedProducts,
  type RichDoc,
  readMinutesOf,
  splitQuestions,
} from "@/lib/content/rich-text";
import { cn } from "@/lib/utils";
import {
  CoverPhoto,
  Field,
  type GetTicket,
  useLeaveWarning,
  useUploads,
} from "./content-form-parts";
import { FormLayout, StillMissing, useFirstError } from "./form-layout";
import { type PageWords, siteWords } from "./page-words";
import { PairRows } from "./pair-rows";
import { FormSection } from "./purchase-parts";
import { RichTextEditor } from "./rich-text-editor";
import { area, input } from "./styles";

/** What the card tells about the text. */
const factsOf = (doc: RichDoc) => ({
  written: !isEmptyDoc(doc),
  minutes: readMinutesOf(doc),
  photos: imagesOf(doc),
  products: linkedProducts(doc).length,
  questions: splitQuestions(doc).questions.length,
});

const nothing = async () => {};
const noUploads = async () => ({ error: "Photos can't be uploaded here." });

export function useContentForm({
  page,
  start,
  photos = [],
  save,
  discard = nothing,
  ticket = noUploads,
}: {
  /** Leave out to add one. */
  page?: {
    id: string;
    slug?: string;
    coverImage?: string | null;
    status: string;
    /** Tells one save from the next: the time of it, or something else that changes. */
    updatedAt: Date | string;
  };
  start: { name?: string; summary?: string; text?: RichDoc };
  /** Photos in use besides the cover and those in the text. */
  photos?: string[];
  save: (
    prev: ContentFormState,
    formData: FormData,
  ) => Promise<ContentFormState>;
  /** Deletes photos that were uploaded but not used after all. */
  discard?: (urls: string[]) => Promise<void>;
  /** For uploading a photo into the folder of this page. */
  ticket?: (name: string) => ReturnType<GetTicket>;
}) {
  const uid = useId();
  const [state, action, pending] = useActionState<ContentFormState, FormData>(
    save,
    {},
  );
  const form = useFirstError(state);

  const [name, setName] = useState(start.name ?? "");
  // The web address follows the name until it's typed by hand
  const [slug, setSlug] = useState(page?.slug ?? "");
  const [ownSlug, setOwnSlug] = useState(Boolean(page?.slug));
  const [summary, setSummary] = useState(start.summary ?? "");
  const [cover, setCover] = useState(page?.coverImage ?? "");
  const [text] = useState(start.text ?? emptyDoc());
  const [facts, setFacts] = useState(() => factsOf(text));
  const [dirty, setDirty] = useState(false);
  const [opened, setOpened] = useState(
    page?.updatedAt instanceof Date
      ? page.updatedAt.toISOString()
      : page?.updatedAt,
  );
  useLeaveWarning(dirty && !pending);

  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.ok) {
      if (state.slug) setSlug(state.slug);
      setOpened(state.updatedAt);
    } else setDirty(true);
  }

  const uploaded = useUploads(
    state,
    [cover, ...facts.photos, ...photos],
    discard,
  );
  const touch = () => setDirty(true);

  return {
    /** The id of a field's box. */
    id: (field: string) => `${uid}-${field}`,
    form,
    page,
    published: page?.status === "PUBLISHED",
    state,
    errors: state.fieldErrors ?? {},
    pending,
    dirty,
    /** Something changed that isn't a box of the form. */
    touch,
    name,
    rename: (value: string) => {
      setName(value);
      if (!ownSlug) setSlug(toSlug(value));
    },
    slug,
    setSlug: (value: string) => {
      setOwnSlug(true);
      setSlug(value);
    },
    summary,
    setSummary,
    cover,
    setCover: (url: string) => {
      setCover(url);
      touch();
    },
    /** The text as it was opened; `facts` keeps up with it. */
    text,
    facts,
    setText: (doc: RichDoc) => {
      const next = factsOf(doc);
      setFacts((f) => (JSON.stringify(f) === JSON.stringify(next) ? f : next));
      touch();
    },
    uploaded,
    getTicket: () => ticket(slug || name || "draft"),
    submit: (intent: "save" | "publish" | "unpublish") => {
      if (!form.current) return;
      const data = new FormData(form.current);
      data.set("intent", intent);
      if (opened) data.set("updatedAt", opened);
      setDirty(false);
      startTransition(() => action(data));
    },
  };
}

type Control = ReturnType<typeof useContentForm>;

/** The form with the dark card beside it. */
export function ContentForm({
  c,
  label,
  fresh,
  rows,
  gaps,
  words = siteWords,
  drafts = true,
  children,
}: {
  c: Control;
  /** "Solution area" */
  label: string;
  /** For one that isn't saved yet: "New area". */
  fresh: string;
  rows: ComponentProps<typeof FormLayout>["rows"];
  gaps: Gap[];
  words?: PageWords;
  /** False when every save goes on the website. */
  drafts?: boolean;
  children: ReactNode;
}) {
  const { published, state } = c;
  return (
    <form
      ref={c.form}
      noValidate
      onChange={c.touch}
      onSubmit={(e) => {
        e.preventDefault();
        // Enter in a box saves; publishing has its own button
        c.submit("save");
      }}
    >
      {c.page ? <input type="hidden" name="id" value={c.page.id} /> : null}
      <FormLayout
        label={label}
        figure={!c.page ? fresh : published ? words.on : words.off}
        note={published ? "Changes show as soon as you save." : words.note}
        rows={rows}
        extra={<StillMissing id={c.id} gaps={gaps} />}
        save={{
          label: published
            ? "Save changes"
            : drafts
              ? words.saveOff
              : words.saveOn,
        }}
        second={
          !drafts
            ? undefined
            : published
              ? { label: words.hide, onClick: () => c.submit("unpublish") }
              : { label: words.saveOn, onClick: () => c.submit("publish") }
        }
        state={state}
        pending={c.pending}
        dirty={c.dirty}
        saved={state.saved && words.saved[state.saved]}
      >
        {children}
      </FormLayout>
    </form>
  );
}

export function NameSection({
  c,
  title,
  name,
  summary,
  children,
}: {
  c: Control;
  title: string;
  /** The box's name in the form, its label and its longest value. */
  name: { field: string; label: string; max: number };
  summary: { field: string; label?: string; max: number; hint: string };
  /** More boxes below these. */
  children?: ReactNode;
}) {
  const nameId = c.id(name.field);
  const summaryId = c.id(summary.field);
  return (
    <FormSection title={title}>
      <div className="grid gap-4">
        <Field id={nameId} label={name.label} error={c.errors[name.field]}>
          <input
            id={nameId}
            name={name.field}
            value={c.name}
            onChange={(e) => c.rename(e.target.value)}
            maxLength={name.max}
            autoComplete="off"
            aria-invalid={Boolean(c.errors[name.field])}
            className={cn(input, "h-11 text-base font-medium")}
          />
        </Field>
        <Field
          id={summaryId}
          label={summary.label ?? "Summary"}
          error={c.errors[summary.field]}
          hint={`${summary.hint} ${c.summary.length} of ${summary.max} characters.`}
        >
          <textarea
            id={summaryId}
            name={summary.field}
            value={c.summary}
            onChange={(e) => c.setSummary(e.target.value)}
            rows={2}
            maxLength={summary.max}
            aria-invalid={Boolean(c.errors[summary.field])}
            className={area}
          />
        </Field>
        {children}
      </div>
    </FormSection>
  );
}

/** The long text, with headings, lists, links and photos. */
export function TextSection({
  c,
  field,
  title,
  description,
  label,
  hint,
  photos = true,
}: {
  c: Control;
  field: string;
  title: string;
  description: string;
  /** For screen readers: "Article text". */
  label: string;
  hint?: ReactNode;
  /** Whether photos can go in it. */
  photos?: boolean;
}) {
  const error = c.errors[field];
  return (
    <FormSection title={title} description={description}>
      <div className="space-y-1.5" data-invalid={error ? true : undefined}>
        <RichTextEditor
          id={c.id(field)}
          name={field}
          label={label}
          initial={c.text}
          invalid={Boolean(error)}
          getTicket={photos ? c.getTicket : undefined}
          onUploaded={c.uploaded}
          onChange={c.setText}
        />
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : hint ? (
          <p className="text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    </FormSection>
  );
}

/** Rows of a name and its text, as a section; `value` is what the form sends. */
export function PairSection({
  c,
  field,
  title,
  description,
  value,
  onChange,
  ...rows
}: {
  c: Control;
  field: string;
  title: string;
  description: string;
  value: string;
} & ComponentProps<typeof PairRows>) {
  const error = c.errors[field];
  return (
    <FormSection title={title} description={description}>
      <div id={c.id(field)} data-invalid={error ? true : undefined}>
        <input type="hidden" name={field} value={value} />
        <PairRows
          {...rows}
          onChange={(all) => {
            onChange(all);
            c.touch();
          }}
        />
        {error ? (
          <p className="mt-3 text-sm text-destructive">{error}</p>
        ) : null}
      </div>
    </FormSection>
  );
}

export const linesOf = (text: string) =>
  text.split(/\r?\n/).filter((l) => l.trim()).length;

/** Short points, one on each line. */
export function LinesField({
  c,
  field,
  label,
  example,
  max,
  rows,
  value,
  onChange,
}: {
  c: Control;
  field: string;
  label: string;
  example: string;
  max: number;
  rows: number;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = c.id(field);
  return (
    <Field
      id={id}
      label={label}
      error={c.errors[field]}
      hint={`For example “${example}”. ${linesOf(value)} of ${max}.`}
    >
      <textarea
        id={id}
        name={field}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        aria-invalid={Boolean(c.errors[field])}
        className={area}
      />
    </Field>
  );
}

export const CoverSection = ({
  c,
  where,
  title = "Cover photo",
  whole,
}: {
  c: Control;
  where: string;
  title?: string;
  /** Instruments without a background, instead of a photo that fills its place. */
  whole?: boolean;
}) => (
  <div id={c.id("coverImage")}>
    <FormSection title={title}>
      <CoverPhoto
        wide
        whole={whole}
        value={c.cover}
        error={c.errors.coverImage}
        hint={`${where} ${
          whole
            ? "On a transparent or white background, about 1200 × 800."
            : "Landscape, about 1600 × 900."
        }`}
        getTicket={c.getTicket}
        onChange={c.setCover}
        onUploaded={c.uploaded}
      />
    </FormSection>
  </div>
);

export function AddressField({
  c,
  base,
  max = 80,
  warning,
}: {
  c: Control;
  /** "/solutions/" */
  base: string;
  max?: number;
  /** What changing it does to a page on the website. */
  warning: string;
}) {
  const id = c.id("slug");
  return (
    <Field
      id={id}
      label="Web address"
      error={c.errors.slug}
      hint={`sirc.com.bd${base}${c.slug || "…"}${c.published ? `. ${warning}` : ""}`}
    >
      <input
        id={id}
        name="slug"
        value={c.slug}
        onChange={(e) => c.setSlug(e.target.value)}
        maxLength={max}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={Boolean(c.errors.slug)}
        className={input}
      />
    </Field>
  );
}

/** A category or kind of work: one that's in use already, or a new one. */
export function ChoiceField({
  c,
  field,
  label,
  options,
  value,
  onChange,
  add,
  example,
  none,
  hint,
}: {
  c: Control;
  field: string;
  label: string;
  /** Those in use. */
  options: string[];
  value: string;
  onChange: (value: string) => void;
  /** "New category" */
  add: string;
  example: string;
  /** What the list says when nothing is chosen. */
  none: string;
  hint?: string;
}) {
  const id = c.id(field);
  const [own, setOwn] = useState(!options.length);
  const [first] = useState(options.includes(value) ? value : "");
  const box = {
    id,
    name: field,
    value,
    "aria-invalid": Boolean(c.errors[field]),
    className: input,
  };
  return (
    <Field
      id={id}
      label={label}
      error={c.errors[field]}
      hint={hint}
      action={
        options.length ? (
          <button
            type="button"
            onClick={() => {
              setOwn(!own);
              onChange(own ? first : "");
            }}
            className="text-[13px] font-medium text-primary underline-offset-2 hover:underline"
          >
            {own ? "Choose from the list" : add}
          </button>
        ) : null
      }
    >
      {own ? (
        <input
          {...box}
          placeholder={`e.g. ${example}`}
          maxLength={40}
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <select {...box} onChange={(e) => onChange(e.target.value)}>
          <option value="">{none}</option>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      )}
    </Field>
  );
}

type Post = { slug: string; title: string; published: boolean };

/** The article that a page and its place in the menu point to. */
export function GuideField({
  c,
  posts,
  value,
  onChange,
}: {
  c: Control;
  posts: Post[];
  value: string;
  onChange: (slug: string) => void;
}) {
  const id = c.id("storyPost");
  const post = posts.find((p) => p.slug === value);
  return (
    <Field
      id={id}
      label="Guide article"
      error={c.errors.storyPost}
      hint={
        value && !post?.published
          ? "Shown once this article is published; until then the general calibration guide."
          : "Shown on the page and in the menu."
      }
    >
      <select
        id={id}
        name="storyPost"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={input}
      >
        <option value="">General calibration guide</option>
        {posts.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.title}
            {p.published ? "" : " (draft)"}
          </option>
        ))}
        {/* One that isn't written yet stays chosen */}
        {value && !post ? (
          <option value={value}>/blog/{value} (not written yet)</option>
        ) : null}
      </select>
    </Field>
  );
}

export const pickButton =
  "cursor-pointer rounded-full border px-3 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors select-none hover:border-foreground/25 hover:text-foreground";
export const pickedButton =
  "border-primary/40 bg-primary/[0.07] text-primary hover:border-primary/40 hover:text-primary";

/** Other pages to link to: press to choose, press again to take out. */
export const LinkPicks = ({
  c,
  field,
  label,
  hint,
  options,
  chosen,
  onChange,
}: {
  c: Control;
  field: string;
  label: string;
  hint?: string;
  options: { slug: string; name: string; published?: boolean }[];
  chosen: string[];
  onChange: (slugs: string[]) => void;
}) => (
  <fieldset id={c.id(field)}>
    <legend className="mb-2 text-sm font-medium">{label}</legend>
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = chosen.includes(o.slug);
        return (
          <label
            key={o.slug}
            className={cn(
              pickButton,
              on && pickedButton,
              "has-focus-visible:ring-4 has-focus-visible:ring-primary/15",
            )}
          >
            <input
              type="checkbox"
              name={field}
              value={o.slug}
              checked={on}
              onChange={() =>
                onChange(
                  on ? chosen.filter((s) => s !== o.slug) : [...chosen, o.slug],
                )
              }
              className="sr-only"
            />
            {o.name}
            {o.published === false ? " (draft)" : null}
          </label>
        );
      })}
    </div>
    {hint ? <p className="mt-2 text-xs text-muted-foreground">{hint}</p> : null}
  </fieldset>
);

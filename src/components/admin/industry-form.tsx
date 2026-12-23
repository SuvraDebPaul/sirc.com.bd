// src/components/admin/industry-form.tsx
// Write or edit an industry: its page (/industries/[slug]) and its row in the Industries
// menu. "Save draft" keeps it off the website; "Publish" puts it on; "Unpublish" takes it
// down. Only admins see Delete.
"use client";

import { Trash2 } from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { toSlug } from "@/config/site";
import type {
  IndustryForEdit,
  IndustryFormOptions,
} from "@/lib/admin/industries";
import {
  deleteIndustry,
  discardIndustryImages,
  getIndustryImageTicket,
  type IndustryFormState,
  saveIndustry,
} from "@/lib/admin/industry-actions";
import { emptyDoc, imagesOf } from "@/lib/content/rich-text";
import { cn } from "@/lib/utils";
import { CheckboxList, PairsField } from "./content-fields";
import {
  CoverField,
  DeleteDialog,
  Field,
  type SavedKind,
  StatusCard,
  useLeaveWarning,
} from "./content-form-parts";
import { IconPicker } from "./icon-picker";
import { RichTextEditor } from "./rich-text-editor";
import { input } from "./styles";

const savedText: Record<SavedKind, string> = {
  draft: "Draft saved. It isn't on the website yet.",
  published: "Published. It's on the website and in the Industries menu now.",
  unpublished: "Unpublished. It's no longer on the website.",
  updated: "Saved. The website shows the changes now.",
};

const textarea = cn(input, "h-auto resize-y py-2 leading-relaxed");
const draft = (c: { name: string; published: boolean }) =>
  c.published ? c.name : `${c.name} (draft)`;

export function IndustryForm({
  industry,
  options,
  canDelete,
  created,
}: {
  /** Omit to add a new industry. */
  industry?: IndustryForEdit;
  options: IndustryFormOptions;
  canDelete: boolean;
  /** Just created (shows a confirmation). */
  created?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [state, formAction, pending] = useActionState<
    IndustryFormState,
    FormData
  >(saveIndustry, {});
  const errors = state.fieldErrors ?? {};
  const published = industry?.status === "PUBLISHED";

  // Web address follows the name until it's edited by hand
  const [name, setName] = useState(industry?.name ?? "");
  const [slug, setSlug] = useState(industry?.slug ?? "");
  const slugTouched = useRef(Boolean(industry));
  const [summary, setSummary] = useState(industry?.summary ?? "");
  const [highlightHref, setHighlightHref] = useState(
    industry?.highlightHref ?? "",
  );
  const [cover, setCover] = useState(industry?.coverImage ?? "");
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Photos uploaded in this session: the ones not kept after saving are deleted again
  const uploaded = useRef<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.ok || !formRef.current) return;
    setDirty(false);
    if (state.slug) setSlug(state.slug);
    const intro = formRef.current.elements.namedItem("intro");
    let kept: string[] = [];
    try {
      kept = imagesOf(
        JSON.parse(intro instanceof HTMLInputElement ? intro.value : "{}"),
      );
    } catch {
      return; // keep everything
    }
    const unused = uploaded.current.filter(
      (u) => u !== cover && !kept.includes(u),
    );
    uploaded.current = [];
    if (unused.length) void discardIndustryImages(unused);
  }, [state, cover]);

  useLeaveWarning(dirty);

  const getTicket = () => getIndustryImageTicket(slug || name || "draft");
  const touch = () => setDirty(true);

  // A guide saved before its article exists stays selectable
  const storyKnown = options.posts.some((p) => p.slug === industry?.storyPost);
  // Every product category, each followed by its sub-categories
  const productOptions = options.categories.flatMap((c) => [
    { value: c.slug, label: c.name },
    ...c.children.map((s) => ({
      value: `${c.slug}/${s.slug}`,
      label: s.name,
      indent: true,
    })),
  ]);

  return (
    <form
      ref={formRef}
      noValidate
      onChange={touch}
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(
          e.currentTarget,
          submitter instanceof HTMLButtonElement ? submitter : null,
        );
        startTransition(() => formAction(data));
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      {industry ? <input type="hidden" name="id" value={industry.id} /> : null}

      <div className="min-w-0 space-y-5 rounded-2xl border bg-background p-5 shadow-xs sm:p-6">
        <Field id={id("name")} label="Name" error={errors.name}>
          <input
            id={id("name")}
            name="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched.current) setSlug(toSlug(e.target.value));
            }}
            maxLength={80}
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            className={cn(input, "h-11 text-base font-medium")}
          />
        </Field>
        <Field
          id={id("slug")}
          label="Web address"
          error={errors.slug}
          hint={
            <>
              /industries/{slug || "…"}
              {published
                ? ". Changing it breaks links people have shared."
                : null}
            </>
          }
        >
          <input
            id={id("slug")}
            name="slug"
            value={slug}
            onChange={(e) => {
              slugTouched.current = true;
              setSlug(e.target.value);
            }}
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(errors.slug)}
            className={input}
          />
        </Field>
        <Field
          id={id("summary")}
          label="Summary"
          error={errors.summary}
          hint={`One sentence under the title, in the Industries menu and in Google. ${summary.length}/240`}
        >
          <textarea
            id={id("summary")}
            name="summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={2}
            maxLength={240}
            aria-invalid={Boolean(errors.summary)}
            className={textarea}
          />
        </Field>
        <div className="space-y-1.5">
          <label htmlFor={id("intro")} className="block text-sm font-medium">
            Introduction
          </label>
          <RichTextEditor
            id={id("intro")}
            name="intro"
            label="Introduction text"
            initial={industry?.intro ?? emptyDoc()}
            invalid={Boolean(errors.intro)}
            getTicket={getTicket}
            onUploaded={(url) => uploaded.current.push(url)}
            onChange={touch}
          />
          {errors.intro ? (
            <p className="text-sm text-destructive">{errors.intro}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              A few paragraphs on what this industry measures and why. Photos
              are optional.
            </p>
          )}
        </div>
        <PairsField
          name="needs"
          legend="Where we help"
          initial={industry?.needs ?? []}
          titleLabel="Need, e.g. Substation maintenance"
          bodyLabel="How we help, in a sentence or two"
          addLabel="Add card"
          max={12}
          error={errors.needs}
          hint="Cards on the page, in this order."
          onChange={touch}
        />
        <CheckboxList
          name="products"
          legend="Instruments for this industry"
          options={productOptions}
          initial={industry?.products ?? []}
          tall
          hint="Tick whole categories or single sub-categories. They're linked in the menu and on the page; new ticks go to the end."
        />
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <StatusCard
          published={published}
          pending={pending}
          error={state.error}
          saved={state.saved}
          savedText={savedText}
          created={created}
          dirty={dirty}
          viewHref={industry ? `/industries/${industry.slug}` : undefined}
        />

        <section className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
            Menu
          </h2>
          <IconPicker
            label={id("icon")}
            initial={industry?.icon ?? null}
            error={errors.icon}
            hint="Shown in the Industries menu and on the page. Auto shows a factory."
          />
          <Field
            id={id("highlightHref")}
            label="Menu card"
            error={errors.highlightHref}
            hint="The coloured card in the menu. Leave on Default for the general one."
          >
            <select
              id={id("highlightHref")}
              name="highlightHref"
              value={highlightHref}
              onChange={(e) => setHighlightHref(e.target.value)}
              className={input}
            >
              <option value="">Default</option>
              <optgroup label="Solution areas">
                {options.solutions.map((s) => (
                  <option key={s.slug} value={`/solutions/${s.slug}`}>
                    {draft(s)}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Services">
                {options.services.map((s) => (
                  <option key={s.slug} value={`/services/${s.slug}`}>
                    {draft(s)}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Product categories">
                {options.categories.map((c) => (
                  <option key={c.slug} value={`/category/${c.slug}`}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </Field>
          {highlightHref ? (
            <>
              <Field
                id={id("highlightTitle")}
                label="Card title"
                error={errors.highlightTitle}
                hint="Leave blank to use the page's name."
              >
                <input
                  id={id("highlightTitle")}
                  name="highlightTitle"
                  defaultValue={industry?.highlightTitle ?? ""}
                  maxLength={60}
                  autoComplete="off"
                  className={input}
                />
              </Field>
              <Field
                id={id("highlightText")}
                label="Card text"
                error={errors.highlightText}
                hint="A few words, e.g. Testing for substations and HT/LT panels"
              >
                <input
                  id={id("highlightText")}
                  name="highlightText"
                  defaultValue={industry?.highlightText ?? ""}
                  maxLength={80}
                  autoComplete="off"
                  className={input}
                />
              </Field>
            </>
          ) : null}
        </section>

        <section className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
            Links
          </h2>
          <CheckboxList
            name="solutions"
            legend="Solution areas"
            options={options.solutions.map((s) => ({
              value: s.slug,
              label: draft(s),
            }))}
            initial={industry?.solutions ?? []}
            hint="Shown as chips in the menu and as cards on the page."
          />
          <CheckboxList
            name="services"
            legend="Services"
            options={options.services.map((s) => ({
              value: s.slug,
              label: draft(s),
            }))}
            initial={industry?.services ?? []}
            hint="Drafts are linked once they're published."
          />
          <Field
            id={id("storyPost")}
            label="Guide article"
            hint="Shown in the menu and on the page. Until it's published, the general calibration guide is shown."
          >
            <select
              id={id("storyPost")}
              name="storyPost"
              defaultValue={industry?.storyPost ?? ""}
              className={input}
            >
              <option value="">General calibration guide</option>
              {options.posts.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {draft(p)}
                </option>
              ))}
              {industry?.storyPost && !storyKnown ? (
                <option value={industry.storyPost}>
                  /blog/{industry.storyPost} (not written yet)
                </option>
              ) : null}
            </select>
          </Field>
          {industry ? (
            <p className="text-xs text-muted-foreground">
              Last saved{" "}
              {industry.updatedAt.toLocaleString("en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Dhaka",
              })}
            </p>
          ) : null}
        </section>

        <CoverField
          value={cover}
          error={errors.coverImage}
          hint="Optional photo above the introduction, also used in link previews. Landscape, about 1600 × 900."
          getTicket={getTicket}
          onChange={(url) => {
            setCover(url);
            touch();
          }}
          onUploaded={(url) => uploaded.current.push(url)}
        />

        {industry && canDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-destructive hover:underline"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete industry
          </button>
        ) : null}
      </aside>

      {confirmDelete && industry ? (
        <DeleteDialog
          title="Delete industry"
          onDelete={() => deleteIndustry(industry.id)}
          onClose={() => setConfirmDelete(false)}
        >
          <p className="text-sm">
            This permanently deletes <strong>{industry.name}</strong> and the
            photos uploaded into it.
            {published
              ? " Its page and menu entry disappear straight away."
              : null}{" "}
            This can&apos;t be undone.
          </p>
          <p className="text-sm text-muted-foreground">
            To take it off the website but keep it, use Unpublish instead.
          </p>
        </DeleteDialog>
      ) : null}
    </form>
  );
}

// src/components/admin/solution-form.tsx
// Write or edit a solution area: its page (/solutions/[slug]) and its row in the Solutions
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
import {
  deleteSolution,
  discardSolutionImages,
  getSolutionImageTicket,
  type SolutionFormState,
  saveSolution,
} from "@/lib/admin/solution-actions";
import type {
  SolutionForEdit,
  SolutionFormOptions,
} from "@/lib/admin/solutions";
import { emptyDoc, imagesOf } from "@/lib/content/rich-text";
import { cn } from "@/lib/utils";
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
  published: "Published. It's on the website and in the Solutions menu now.",
  unpublished: "Unpublished. It's no longer on the website.",
  updated: "Saved. The website shows the changes now.",
};

const textarea = cn(input, "h-auto resize-y py-2 leading-relaxed");
const lineCount = (v: string) =>
  v.split(/\r?\n/).filter((l) => l.trim()).length;

export function SolutionForm({
  solution,
  options,
  canDelete,
  created,
}: {
  /** Omit to add a new solution area. */
  solution?: SolutionForEdit;
  options: SolutionFormOptions;
  canDelete: boolean;
  /** Just created (shows a confirmation). */
  created?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [state, formAction, pending] = useActionState<
    SolutionFormState,
    FormData
  >(saveSolution, {});
  const errors = state.fieldErrors ?? {};
  const published = solution?.status === "PUBLISHED";

  // Web address follows the name until it's edited by hand
  const [name, setName] = useState(solution?.name ?? "");
  const [slug, setSlug] = useState(solution?.slug ?? "");
  const slugTouched = useRef(Boolean(solution));
  const [summary, setSummary] = useState(solution?.summary ?? "");
  const [servicesText, setServicesText] = useState(
    solution?.services.join("\n") ?? "",
  );
  const [outcomesText, setOutcomesText] = useState(
    solution?.outcomes.join("\n") ?? "",
  );
  const [cover, setCover] = useState(solution?.coverImage ?? "");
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
    if (unused.length) void discardSolutionImages(unused);
  }, [state, cover]);

  useLeaveWarning(dirty);

  const getTicket = () => getSolutionImageTicket(slug || name || "draft");
  const touch = () => setDirty(true);

  // A guide saved before its article exists (or an unpublished one) stays selectable
  const storyKnown = options.posts.some((p) => p.slug === solution?.storyPost);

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
      {solution ? <input type="hidden" name="id" value={solution.id} /> : null}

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
              /solutions/{slug || "…"}
              {published
                ? ". Changing it breaks links people have shared; links from industry and service pages are updated."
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
          hint={`One sentence under the title, on the solution cards and in Google. ${summary.length}/240`}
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
            initial={solution?.intro ?? emptyDoc()}
            invalid={Boolean(errors.intro)}
            getTicket={getTicket}
            onUploaded={(url) => uploaded.current.push(url)}
            onChange={touch}
          />
          {errors.intro ? (
            <p className="text-sm text-destructive">{errors.intro}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              A few paragraphs on the problem you solve and how you work. Photos
              are optional.
            </p>
          )}
        </div>
        <Field
          id={id("services")}
          label="What we do"
          error={errors.services}
          hint={`One service per line (${lineCount(servicesText)}/30), e.g. "Relay testing: checks that protection trips at the right current and time". The menu shows the part before the colon; the page shows both.`}
        >
          <textarea
            id={id("services")}
            name="services"
            value={servicesText}
            onChange={(e) => setServicesText(e.target.value)}
            rows={12}
            aria-invalid={Boolean(errors.services)}
            className={textarea}
          />
        </Field>
        <Field
          id={id("outcomes")}
          label="What you receive"
          error={errors.outcomes}
          hint={`One short point per line (${lineCount(outcomesText)}/12), e.g. "Commissioning records ready for handover".`}
        >
          <textarea
            id={id("outcomes")}
            name="outcomes"
            value={outcomesText}
            onChange={(e) => setOutcomesText(e.target.value)}
            rows={4}
            aria-invalid={Boolean(errors.outcomes)}
            className={textarea}
          />
        </Field>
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
          viewHref={solution ? `/solutions/${solution.slug}` : undefined}
        />

        <section className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
            Menu
          </h2>
          <IconPicker
            label={id("icon")}
            initial={solution?.icon ?? null}
            error={errors.icon}
            hint="Shown in the Solutions menu and on the page. Auto shows a wrench."
          />
          <fieldset className="space-y-1.5">
            <legend className="mb-1.5 text-sm font-medium">
              Instruments we use
            </legend>
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2">
              {options.categories.map((c) => (
                <label
                  key={c.slug}
                  className="flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    name="productCategories"
                    value={c.slug}
                    defaultChecked={solution?.productCategories.includes(
                      c.slug,
                    )}
                    className="mt-0.5 size-4 accent-primary"
                  />
                  {c.name}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Product categories shown as links in the menu and on the page.
            </p>
          </fieldset>
          <Field
            id={id("highlightCategory")}
            label="Menu card"
            hint="The coloured card in the menu: a product category, or booking a visit."
          >
            <select
              id={id("highlightCategory")}
              name="highlightCategory"
              defaultValue={solution?.highlightCategory ?? ""}
              className={input}
            >
              <option value="">Book an on-site inspection</option>
              {options.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id={id("highlightText")}
            label="Menu card text"
            error={errors.highlightText}
            hint="A few words, e.g. Cable fault locators and route tracers"
          >
            <input
              id={id("highlightText")}
              name="highlightText"
              defaultValue={solution?.highlightText ?? ""}
              maxLength={80}
              autoComplete="off"
              className={input}
            />
          </Field>
        </section>

        <section className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
            Links
          </h2>
          <Field
            id={id("coreService")}
            label="Core service"
            error={errors.coreService}
            hint="The service page linked at the bottom of the page."
          >
            <select
              id={id("coreService")}
              name="coreService"
              defaultValue={solution?.coreService ?? ""}
              className={input}
            >
              <option value="">None</option>
              {options.services.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.title}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id={id("storyPost")}
            label="Guide article"
            hint="Shown in the menu and on the page. Until it's published, the general calibration guide is shown."
          >
            <select
              id={id("storyPost")}
              name="storyPost"
              defaultValue={solution?.storyPost ?? ""}
              className={input}
            >
              <option value="">General calibration guide</option>
              {options.posts.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.title}
                  {p.published ? "" : " (draft)"}
                </option>
              ))}
              {solution?.storyPost && !storyKnown ? (
                <option value={solution.storyPost}>
                  /blog/{solution.storyPost} (not written yet)
                </option>
              ) : null}
            </select>
          </Field>
          {solution ? (
            <p className="text-xs text-muted-foreground">
              Last saved{" "}
              {solution.updatedAt.toLocaleString("en-GB", {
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

        {solution && canDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-destructive hover:underline"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete solution area
          </button>
        ) : null}
      </aside>

      {confirmDelete && solution ? (
        <DeleteDialog
          title="Delete solution area"
          onDelete={() => deleteSolution(solution.id)}
          onClose={() => setConfirmDelete(false)}
        >
          <p className="text-sm">
            This permanently deletes <strong>{solution.name}</strong> and the
            photos uploaded into it.
            {published
              ? " Its page and menu entry disappear straight away, and links to it from industry and service pages are removed."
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

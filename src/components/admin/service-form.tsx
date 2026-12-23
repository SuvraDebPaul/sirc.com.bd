// src/components/admin/service-form.tsx
// Write or edit a core service: its page (/services/[slug]) and its card on /solutions and
// /about. "Save draft" keeps it off the website; "Publish" puts it on; "Unpublish" takes it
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
  deleteService,
  discardServiceImages,
  getServiceImageTicket,
  type ServiceFormState,
  saveService,
} from "@/lib/admin/service-actions";
import type { ServiceForEdit, ServiceFormOptions } from "@/lib/admin/services";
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
  published: "Published. It's on the website now.",
  unpublished: "Unpublished. It's no longer on the website.",
  updated: "Saved. The website shows the changes now.",
};

const textarea = cn(input, "h-auto resize-y py-2 leading-relaxed");
const lineCount = (v: string) =>
  v.split(/\r?\n/).filter((l) => l.trim()).length;

export function ServiceForm({
  service,
  options,
  canDelete,
  created,
}: {
  /** Omit to add a new service. */
  service?: ServiceForEdit;
  options: ServiceFormOptions;
  canDelete: boolean;
  /** Just created (shows a confirmation). */
  created?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [state, formAction, pending] = useActionState<
    ServiceFormState,
    FormData
  >(saveService, {});
  const errors = state.fieldErrors ?? {};
  const published = service?.status === "PUBLISHED";

  // Web address follows the name until it's edited by hand
  const [title, setTitle] = useState(service?.title ?? "");
  const [slug, setSlug] = useState(service?.slug ?? "");
  const slugTouched = useRef(Boolean(service));
  const [summary, setSummary] = useState(service?.summary ?? "");
  const [scopeText, setScopeText] = useState(service?.scope.join("\n") ?? "");
  const [deliverablesText, setDeliverablesText] = useState(
    service?.deliverables.join("\n") ?? "",
  );
  const [cover, setCover] = useState(service?.coverImage ?? "");
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Photos uploaded in this session: the ones not kept after saving are deleted again
  const uploaded = useRef<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.ok || !formRef.current) return;
    setDirty(false);
    if (state.slug) setSlug(state.slug);
    const overview = formRef.current.elements.namedItem("overview");
    let kept: string[] = [];
    try {
      kept = imagesOf(
        JSON.parse(
          overview instanceof HTMLInputElement ? overview.value : "{}",
        ),
      );
    } catch {
      return; // keep everything
    }
    const unused = uploaded.current.filter(
      (u) => u !== cover && !kept.includes(u),
    );
    uploaded.current = [];
    if (unused.length) void discardServiceImages(unused);
  }, [state, cover]);

  useLeaveWarning(dirty);

  const getTicket = () => getServiceImageTicket(slug || title || "draft");
  const touch = () => setDirty(true);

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
      {service ? <input type="hidden" name="id" value={service.id} /> : null}

      <div className="min-w-0 space-y-5 rounded-2xl border bg-background p-5 shadow-xs sm:p-6">
        <Field id={id("title")} label="Name" error={errors.title}>
          <input
            id={id("title")}
            name="title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched.current) setSlug(toSlug(e.target.value));
            }}
            maxLength={80}
            autoComplete="off"
            aria-invalid={Boolean(errors.title)}
            className={cn(input, "h-11 text-base font-medium")}
          />
        </Field>
        <Field
          id={id("slug")}
          label="Web address"
          error={errors.slug}
          hint={
            <>
              /services/{slug || "…"}
              {published
                ? ". Changing it breaks links people have shared; links from solution and industry pages are updated."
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
          hint={`One sentence under the title, on the service cards and in Google. ${summary.length}/240`}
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
          <label htmlFor={id("overview")} className="block text-sm font-medium">
            Overview
          </label>
          <RichTextEditor
            id={id("overview")}
            name="overview"
            label="Overview text"
            initial={service?.overview ?? emptyDoc()}
            invalid={Boolean(errors.overview)}
            getTicket={getTicket}
            onUploaded={(url) => uploaded.current.push(url)}
            onChange={touch}
          />
          {errors.overview ? (
            <p className="text-sm text-destructive">{errors.overview}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              A few paragraphs on what the service covers, where it&apos;s done
              (on site or in the lab) and typical turnaround. Photos are
              optional.
            </p>
          )}
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Field
            id={id("scope")}
            label="Scope"
            error={errors.scope}
            hint={`One item per line (${lineCount(scopeText)}/20), e.g. "Pressure gauges and transmitters".`}
          >
            <textarea
              id={id("scope")}
              name="scope"
              value={scopeText}
              onChange={(e) => setScopeText(e.target.value)}
              rows={7}
              aria-invalid={Boolean(errors.scope)}
              className={textarea}
            />
          </Field>
          <Field
            id={id("deliverables")}
            label="What you receive"
            error={errors.deliverables}
            hint={`One item per line (${lineCount(deliverablesText)}/12), e.g. "Calibration certificate with results".`}
          >
            <textarea
              id={id("deliverables")}
              name="deliverables"
              value={deliverablesText}
              onChange={(e) => setDeliverablesText(e.target.value)}
              rows={7}
              aria-invalid={Boolean(errors.deliverables)}
              className={textarea}
            />
          </Field>
        </div>
        <PairsField
          name="process"
          legend="How it works"
          initial={service?.process ?? []}
          titleLabel="Step title"
          bodyLabel="What happens in this step"
          addLabel="Add step"
          max={12}
          error={errors.process}
          hint="The steps in order, shown numbered on the page."
          onChange={touch}
        />
        <PairsField
          name="faqs"
          legend="Questions"
          initial={service?.faqs ?? []}
          titleLabel="Question"
          bodyLabel="Answer"
          addLabel="Add question"
          max={20}
          error={errors.faqs}
          hint="Common questions with short answers. They can also appear in Google results."
          onChange={touch}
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
          viewHref={service ? `/services/${service.slug}` : undefined}
        />

        <section className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
            Links
          </h2>
          <IconPicker
            label={id("icon")}
            initial={service?.icon ?? null}
            error={errors.icon}
            hint="Shown on the service cards and the page. Auto shows a wrench."
          />
          <CheckboxList
            name="productCategories"
            legend="Instruments we use"
            options={options.categories.map((c) => ({
              value: c.slug,
              label: c.name,
            }))}
            initial={service?.productCategories ?? []}
            hint="Product categories linked on the page."
          />
          <CheckboxList
            name="solutions"
            legend="Related solution areas"
            options={options.solutions.map((s) => ({
              value: s.slug,
              label: s.published ? s.name : `${s.name} (draft)`,
            }))}
            initial={service?.solutions ?? []}
            hint="Drafts are linked once they're published."
          />
          {service ? (
            <p className="text-xs text-muted-foreground">
              Last saved{" "}
              {service.updatedAt.toLocaleString("en-GB", {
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
          hint="Optional photo above the overview, also used in link previews. Landscape, about 1600 × 900."
          getTicket={getTicket}
          onChange={(url) => {
            setCover(url);
            touch();
          }}
          onUploaded={(url) => uploaded.current.push(url)}
        />

        {service && canDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-destructive hover:underline"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete service
          </button>
        ) : null}
      </aside>

      {confirmDelete && service ? (
        <DeleteDialog
          title="Delete service"
          onDelete={() => deleteService(service.id)}
          onClose={() => setConfirmDelete(false)}
        >
          <p className="text-sm">
            This permanently deletes <strong>{service.title}</strong> and the
            photos uploaded into it.
            {published
              ? " Its page disappears straight away, and links to it from solution and industry pages are removed."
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

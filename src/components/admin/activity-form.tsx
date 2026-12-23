// src/components/admin/activity-form.tsx
// Write or edit a field activity: its page (/activities/[slug]) and its row in the
// Resources menu. "Save draft" keeps it off the website; "Publish" puts it on; "Unpublish"
// takes it down. Only admins see Delete.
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
  ActivityForEdit,
  ActivityFormOptions,
} from "@/lib/admin/activities";
import {
  type ActivityFormState,
  deleteActivity,
  discardActivityImages,
  getActivityImageTicket,
  saveActivity,
} from "@/lib/admin/activity-actions";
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
import { RichTextEditor } from "./rich-text-editor";
import { input } from "./styles";

const savedText: Record<SavedKind, string> = {
  draft: "Draft saved. It isn't on the website yet.",
  published: "Published. It's on the website and in the Resources menu now.",
  unpublished: "Unpublished. It's no longer on the website.",
  updated: "Saved. The website shows the changes now.",
};

const textarea = cn(input, "h-auto resize-y py-2 leading-relaxed");
const draft = (c: { name: string; published: boolean }) =>
  c.published ? c.name : `${c.name} (draft)`;

export function ActivityForm({
  activity,
  options,
  canDelete,
  created,
}: {
  /** Omit to add a new activity. */
  activity?: ActivityForEdit;
  options: ActivityFormOptions;
  canDelete: boolean;
  /** Just created (shows a confirmation). */
  created?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [state, formAction, pending] = useActionState<
    ActivityFormState,
    FormData
  >(saveActivity, {});
  const errors = state.fieldErrors ?? {};
  const published = activity?.status === "PUBLISHED";

  // Web address follows the title until it's edited by hand
  const [title, setTitle] = useState(activity?.title ?? "");
  const [slug, setSlug] = useState(activity?.slug ?? "");
  const slugTouched = useRef(Boolean(activity));
  const [summary, setSummary] = useState(activity?.summary ?? "");
  const [cover, setCover] = useState(activity?.coverImage ?? "");
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Photos uploaded in this session: the ones not kept after saving are deleted again
  const uploaded = useRef<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.ok || !formRef.current) return;
    setDirty(false);
    if (state.slug) setSlug(state.slug);
    const body = formRef.current.elements.namedItem("body");
    let kept: string[] = [];
    try {
      kept = imagesOf(
        JSON.parse(body instanceof HTMLInputElement ? body.value : "{}"),
      );
    } catch {
      return; // keep everything
    }
    const unused = uploaded.current.filter(
      (u) => u !== cover && !kept.includes(u),
    );
    uploaded.current = [];
    if (unused.length) void discardActivityImages(unused);
  }, [state, cover]);

  useLeaveWarning(dirty);

  const getTicket = () => getActivityImageTicket(slug || title || "draft");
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
      {activity ? <input type="hidden" name="id" value={activity.id} /> : null}

      <div className="min-w-0 space-y-5 rounded-2xl border bg-background p-5 shadow-xs sm:p-6">
        <Field id={id("title")} label="Title" error={errors.title}>
          <input
            id={id("title")}
            name="title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched.current) setSlug(toSlug(e.target.value));
            }}
            maxLength={100}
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
              /activities/{slug || "…"}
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
            maxLength={100}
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
          hint={`One sentence under the title, on the activity cards and in Google. ${summary.length}/240`}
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
          <label htmlFor={id("body")} className="block text-sm font-medium">
            What the job involves
          </label>
          <RichTextEditor
            id={id("body")}
            name="body"
            label="Activity text"
            initial={activity?.body ?? emptyDoc()}
            invalid={Boolean(errors.body)}
            getTicket={getTicket}
            onUploaded={(url) => uploaded.current.push(url)}
            onChange={touch}
          />
          {errors.body ? (
            <p className="text-sm text-destructive">{errors.body}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              What you test, how the day runs and what the client receives.
              Photos from the job help; name a client only with their
              permission.
            </p>
          )}
        </div>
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
          viewHref={activity ? `/activities/${activity.slug}` : undefined}
        />

        <section className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
            Details
          </h2>
          <Field
            id={id("kind")}
            label="Label"
            error={errors.kind}
            hint="Short, shown above the title and in the menu, e.g. Field testing."
          >
            <input
              id={id("kind")}
              name="kind"
              list={id("kinds")}
              defaultValue={activity?.kind ?? ""}
              maxLength={40}
              autoComplete="off"
              className={input}
            />
            <datalist id={id("kinds")}>
              {options.kinds.map((k) => (
                <option key={k} value={k} />
              ))}
            </datalist>
          </Field>
          <Field
            id={id("relatedHref")}
            label="Learn more link"
            error={errors.relatedHref}
            hint="Shown at the end of the page, once that page is published."
          >
            <select
              id={id("relatedHref")}
              name="relatedHref"
              defaultValue={activity?.relatedHref ?? ""}
              className={input}
            >
              <option value="">None</option>
              <optgroup label="Services">
                {options.services.map((s) => (
                  <option key={s.slug} value={`/services/${s.slug}`}>
                    {draft(s)}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Solution areas">
                {options.solutions.map((s) => (
                  <option key={s.slug} value={`/solutions/${s.slug}`}>
                    {draft(s)}
                  </option>
                ))}
              </optgroup>
            </select>
          </Field>
          {activity ? (
            <p className="text-xs text-muted-foreground">
              Last saved{" "}
              {activity.updatedAt.toLocaleString("en-GB", {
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
          hint="Optional photo above the text, also used in link previews. Landscape, about 1600 × 900."
          getTicket={getTicket}
          onChange={(url) => {
            setCover(url);
            touch();
          }}
          onUploaded={(url) => uploaded.current.push(url)}
        />

        {activity && canDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-destructive hover:underline"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete activity
          </button>
        ) : null}
      </aside>

      {confirmDelete && activity ? (
        <DeleteDialog
          title="Delete activity"
          onDelete={() => deleteActivity(activity.id)}
          onClose={() => setConfirmDelete(false)}
        >
          <p className="text-sm">
            This permanently deletes <strong>{activity.title}</strong> and the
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

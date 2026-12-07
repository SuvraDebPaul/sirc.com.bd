// src/components/admin/gallery-form.tsx
// Add or edit a gallery album (/gallery#slug and the Resources menu). "Save draft" keeps it
// off the website; "Publish" puts it on (it needs at least one photo); "Unpublish" takes it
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
import type { AlbumForEdit } from "@/lib/admin/gallery";
import {
  type AlbumFormState,
  deleteAlbum,
  discardAlbumImages,
  getAlbumImageTicket,
  saveAlbum,
} from "@/lib/admin/gallery-actions";
import { cn } from "@/lib/utils";
import {
  DeleteDialog,
  Field,
  type SavedKind,
  StatusCard,
  useLeaveWarning,
} from "./content-form-parts";
import { PhotosField } from "./photos-field";
import { input } from "./taxonomy-forms";

const savedText: Record<SavedKind, string> = {
  draft: "Draft saved. It isn't on the website yet.",
  published: "Published. It's in the gallery and the Resources menu now.",
  unpublished: "Unpublished. It's no longer on the website.",
  updated: "Saved. The website shows the changes now.",
};

export function GalleryForm({
  album,
  canDelete,
  created,
}: {
  /** Omit to add a new album. */
  album?: AlbumForEdit;
  canDelete: boolean;
  /** Just created (shows a confirmation). */
  created?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [state, formAction, pending] = useActionState<AlbumFormState, FormData>(
    saveAlbum,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const published = album?.status === "PUBLISHED";

  // Web address follows the title until it's edited by hand
  const [title, setTitle] = useState(album?.title ?? "");
  const [slug, setSlug] = useState(album?.slug ?? "");
  const slugTouched = useRef(Boolean(album));
  const [summary, setSummary] = useState(album?.summary ?? "");
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Photos uploaded in this session: the ones not kept after saving are deleted again
  const uploaded = useRef<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.ok || !formRef.current) return;
    setDirty(false);
    if (state.slug) setSlug(state.slug);
    const field = formRef.current.elements.namedItem("photos");
    let kept: string[] = [];
    try {
      kept = (
        JSON.parse(field instanceof HTMLInputElement ? field.value : "[]") as {
          url: string;
        }[]
      ).map((p) => p.url);
    } catch {
      return; // keep everything
    }
    const unused = uploaded.current.filter((u) => !kept.includes(u));
    uploaded.current = [];
    if (unused.length) void discardAlbumImages(unused);
  }, [state]);

  useLeaveWarning(dirty);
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
      {album ? <input type="hidden" name="id" value={album.id} /> : null}

      <div className="min-w-0 space-y-5 rounded-2xl border bg-background p-5 shadow-xs sm:p-6">
        <Field id={id("title")} label="Album title" error={errors.title}>
          <input
            id={id("title")}
            name="title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched.current) setSlug(toSlug(e.target.value));
            }}
            maxLength={60}
            autoComplete="off"
            aria-invalid={Boolean(errors.title)}
            className={cn(input, "h-11 text-base font-medium")}
          />
        </Field>
        <Field
          id={id("slug")}
          label="Link name"
          error={errors.slug}
          hint={<>/gallery#{slug || "…"}</>}
        >
          <input
            id={id("slug")}
            name="slug"
            value={slug}
            onChange={(e) => {
              slugTouched.current = true;
              setSlug(e.target.value);
            }}
            maxLength={60}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(errors.slug)}
            className={input}
          />
        </Field>
        <Field
          id={id("summary")}
          label="Description"
          error={errors.summary}
          hint={`Optional, one or two sentences under the album title. ${summary.length}/240`}
        >
          <textarea
            id={id("summary")}
            name="summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={2}
            maxLength={240}
            className={cn(input, "h-auto resize-y py-2 leading-relaxed")}
          />
        </Field>
        <PhotosField
          name="photos"
          initial={album?.photos ?? []}
          getTicket={() => getAlbumImageTicket(slug || title || "draft")}
          onUploaded={(url) => uploaded.current.push(url)}
          onChange={touch}
          error={errors.photos}
        />
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <StatusCard
          published={published}
          pending={pending}
          error={state.error}
          saved={state.saved}
          savedText={savedText}
          created={created}
          dirty={dirty}
          viewHref={album ? `/gallery#${album.slug}` : undefined}
        />
        {album ? (
          <p className="px-1 text-xs text-muted-foreground">
            Last saved{" "}
            {album.updatedAt.toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Dhaka",
            })}
            . Removed photos are deleted when you save.
          </p>
        ) : null}
        {album && canDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-destructive hover:underline"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete album
          </button>
        ) : null}
      </aside>

      {confirmDelete && album ? (
        <DeleteDialog
          title="Delete album"
          onDelete={() => deleteAlbum(album.id)}
          onClose={() => setConfirmDelete(false)}
        >
          <p className="text-sm">
            This permanently deletes <strong>{album.title}</strong> and its{" "}
            {album.photos.length} photo{album.photos.length === 1 ? "" : "s"}.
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

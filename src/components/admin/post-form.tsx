// src/components/admin/post-form.tsx
// Write or edit an article. "Save draft" keeps it off the website; "Publish" puts it on
// /blog; "Unpublish" takes it down again. Only admins see Delete.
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
  deletePost,
  discardPostImages,
  getPostImageTicket,
  type PostFormState,
  savePost,
} from "@/lib/admin/post-actions";
import type { PostForEdit } from "@/lib/admin/posts";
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
  published: "Published. It's on the blog now.",
  unpublished: "Unpublished. It's no longer on the website.",
  updated: "Saved. The website shows the changes now.",
};

export function PostForm({
  post,
  categories,
  canDelete,
  created,
}: {
  /** Omit to write a new article. */
  post?: PostForEdit;
  categories: string[];
  canDelete: boolean;
  /** Just created (shows a confirmation). */
  created?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [state, formAction, pending] = useActionState<PostFormState, FormData>(
    savePost,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const published = post?.status === "PUBLISHED";

  // Web address follows the title until it's edited by hand
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const slugTouched = useRef(Boolean(post));
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [cover, setCover] = useState(post?.coverImage ?? "");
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
      // keep everything
      return;
    }
    const unused = uploaded.current.filter(
      (u) => u !== cover && !kept.includes(u),
    );
    uploaded.current = [];
    if (unused.length) void discardPostImages(unused);
  }, [state, cover]);

  useLeaveWarning(dirty);

  const getTicket = () => getPostImageTicket(slug || title || "draft");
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
      {post ? <input type="hidden" name="id" value={post.id} /> : null}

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
            maxLength={160}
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
              /blog/{slug || "…"}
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
          id={id("excerpt")}
          label="Summary"
          error={errors.excerpt}
          hint={`One or two sentences for the blog list, Google and link previews. ${excerpt.length}/300`}
        >
          <textarea
            id={id("excerpt")}
            name="excerpt"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            rows={2}
            maxLength={300}
            aria-invalid={Boolean(errors.excerpt)}
            className={cn(input, "h-auto resize-y py-2 leading-relaxed")}
          />
        </Field>
        <div className="space-y-1.5">
          <label htmlFor={id("body")} className="block text-sm font-medium">
            Article
          </label>
          <RichTextEditor
            id={id("body")}
            name="body"
            label="Article text"
            initial={post?.body ?? emptyDoc()}
            invalid={Boolean(errors.body)}
            getTicket={getTicket}
            onUploaded={(url) => uploaded.current.push(url)}
            onChange={touch}
          />
          {errors.body ? (
            <p className="text-sm text-destructive">{errors.body}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Use Heading for sections. Select words, then Link to link them.
              Click a photo to add its description and caption.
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
          viewHref={post ? `/blog/${post.slug}` : undefined}
        />

        <section className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
            Details
          </h2>
          <Field id={id("category")} label="Category" error={errors.category}>
            <input
              id={id("category")}
              name="category"
              defaultValue={post?.category ?? ""}
              list={id("categories")}
              maxLength={40}
              autoComplete="off"
              aria-invalid={Boolean(errors.category)}
              className={input}
            />
            <datalist id={id("categories")}>
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field id={id("author")} label="Author" error={errors.author}>
            <input
              id={id("author")}
              name="author"
              defaultValue={post?.author ?? "SIRC Engineering"}
              maxLength={80}
              aria-invalid={Boolean(errors.author)}
              className={input}
            />
          </Field>
          <Field
            id={id("tags")}
            label="Tags"
            error={errors.tags}
            hint="Separate with commas, e.g. Calibration, Multimeters"
          >
            <input
              id={id("tags")}
              name="tags"
              defaultValue={post?.tags.join(", ") ?? ""}
              maxLength={400}
              autoComplete="off"
              className={input}
            />
          </Field>
          <Field
            id={id("publishedAt")}
            label="Date shown"
            error={errors.publishedAt}
            hint="Leave empty to use the day it's published."
          >
            <input
              id={id("publishedAt")}
              name="publishedAt"
              type="date"
              defaultValue={post?.publishedAt ?? ""}
              className={input}
            />
          </Field>
          {post ? (
            <p className="text-xs text-muted-foreground">
              About {post.readMinutes} min read · last saved{" "}
              {post.updatedAt.toLocaleString("en-GB", {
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
          hint="Shown at the top of the article and in link previews. Landscape, about 1600 × 900."
          getTicket={getTicket}
          onChange={(url) => {
            setCover(url);
            touch();
          }}
          onUploaded={(url) => uploaded.current.push(url)}
        />

        {post && canDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-destructive hover:underline"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete article
          </button>
        ) : null}
      </aside>

      {confirmDelete && post ? (
        <DeletePostDialog post={post} onClose={() => setConfirmDelete(false)} />
      ) : null}
    </form>
  );
}

function DeletePostDialog({
  post,
  onClose,
}: {
  post: PostForEdit;
  onClose: () => void;
}) {
  return (
    <DeleteDialog
      title="Delete article"
      onDelete={() => deletePost(post.id)}
      onClose={onClose}
    >
      <p className="text-sm">
        This permanently deletes <strong>{post.title}</strong> and the photos
        uploaded into it.
        {post.status === "PUBLISHED"
          ? " It disappears from the blog straight away."
          : null}{" "}
        This can&apos;t be undone.
      </p>
      <p className="text-sm text-muted-foreground">
        To take it off the website but keep it, use Unpublish instead.
      </p>
    </DeleteDialog>
  );
}

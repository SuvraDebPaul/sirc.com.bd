// src/components/admin/post-form.tsx
// Write or edit an article. "Save draft" keeps it off the website; "Publish" puts it on
// /blog; "Unpublish" takes it down again. Only admins see Delete.
"use client";

import {
  Check,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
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
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { Dialog } from "./dialog";
import { RichTextEditor } from "./rich-text-editor";
import { btn, input, primary } from "./taxonomy-forms";
import { thumbUrl } from "./thumb";

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

const savedText: Record<NonNullable<PostFormState["saved"]>, string> = {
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

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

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

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <section className="space-y-3 rounded-2xl border bg-background p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Status</h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-medium",
                published
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700",
              )}
            >
              {published ? "Published" : "Draft"}
            </span>
          </div>
          {published ? (
            <>
              <button
                type="submit"
                name="intent"
                value="save"
                disabled={pending}
                className={cn(primary, "w-full justify-center")}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                Save changes
              </button>
              <button
                type="submit"
                name="intent"
                value="unpublish"
                disabled={pending}
                className={cn(btn, "h-10 w-full justify-center")}
              >
                Unpublish
              </button>
            </>
          ) : (
            <>
              <button
                type="submit"
                name="intent"
                value="publish"
                disabled={pending}
                className={cn(primary, "w-full justify-center")}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                Publish
              </button>
              <button
                type="submit"
                name="intent"
                value="save"
                disabled={pending}
                className={cn(btn, "h-10 w-full justify-center")}
              >
                Save draft
              </button>
            </>
          )}
          {state.error && !pending ? (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          ) : state.saved && !pending ? (
            <output className="flex items-start gap-1.5 text-sm text-emerald-700">
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {savedText[state.saved]}
            </output>
          ) : created && !dirty ? (
            <output className="flex items-start gap-1.5 text-sm text-emerald-700">
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {published ? savedText.published : savedText.draft}
            </output>
          ) : dirty ? (
            <p className="text-xs text-amber-700">Unsaved changes</p>
          ) : null}
          {published && post ? (
            <Link
              href={`/blog/${post.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              View on the website
            </Link>
          ) : null}
        </section>

        <section className="space-y-4 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="text-sm font-semibold">Details</h2>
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

function CoverField({
  value,
  error,
  getTicket,
  onChange,
  onUploaded,
}: {
  value: string;
  error?: string;
  getTicket: () => ReturnType<typeof getPostImageTicket>;
  onChange: (url: string) => void;
  onUploaded: (url: string) => void;
}) {
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const use = (url: string) => {
    setBroken(false);
    onChange(url);
  };
  const upload = (file: File) =>
    start(async () => {
      setStatus(null);
      try {
        if (!file.type.startsWith("image/"))
          throw new Error("Choose an image file.");
        if (file.size > MAX_UPLOAD_BYTES)
          throw new Error("The image is over 10 MB.");
        const ticket = await getTicket();
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        onUploaded(res.secure_url);
        use(res.secure_url);
        setStatus(null);
      } catch (e) {
        setStatus(e instanceof Error ? e.message : "Upload failed.");
      }
    });
  const applyLink = () => {
    if (!link.trim()) return;
    use(link.trim());
    setLink("");
  };

  return (
    <section className="space-y-3 rounded-2xl border bg-background p-5 shadow-xs">
      <h2 className="text-sm font-semibold">Cover photo (optional)</h2>
      <input type="hidden" name="coverImage" value={value} />
      <div className="grid aspect-[16/9] place-items-center overflow-hidden rounded-lg border bg-muted/30">
        {value && !broken ? (
          // biome-ignore lint/performance/noImgElement: admin preview of any image source
          <img
            src={thumbUrl(value, 640)}
            alt="Cover preview"
            onError={() => setBroken(true)}
            className="size-full object-cover"
          />
        ) : (
          <span className="px-4 text-center text-xs text-muted-foreground">
            {broken ? "This image can't be loaded." : "No cover photo"}
          </span>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/webp,image/avif,image/jpeg"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <span className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className={cn(btn, "flex-1 justify-center")}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="size-4" aria-hidden="true" />
          )}
          {value ? "Replace" : "Upload"}
        </button>
        {value ? (
          <button type="button" onClick={() => use("")} className={btn}>
            <X className="size-4" aria-hidden="true" />
            Remove
          </button>
        ) : null}
      </span>
      <span className="flex gap-2">
        <input
          type="url"
          aria-label="Cover photo link"
          placeholder="…or paste a link (https://)"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyLink();
            }
          }}
          className={cn(input, "h-9 min-w-0 flex-1")}
        />
        <button
          type="button"
          disabled={!link.trim()}
          onClick={applyLink}
          className={btn}
          aria-label="Use this link"
        >
          <Link2 className="size-4" aria-hidden="true" />
        </button>
      </span>
      <p
        role={error ? "alert" : "status"}
        className={cn(
          "text-xs",
          error ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {error ??
          status ??
          "Shown at the top of the article and in link previews. Landscape, about 1600 × 900."}
      </p>
    </section>
  );
}

function DeletePostDialog({
  post,
  onClose,
}: {
  post: PostForEdit;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog title="Delete article" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm">
          This permanently deletes <strong>{post.title}</strong> and the photos
          uploaded into it.
          {post.status === "PUBLISHED"
            ? " It disappears from the blog straight away."
            : null}{" "}
          This can't be undone.
        </p>
        <p className="text-sm text-muted-foreground">
          To take it off the website but keep it, use Unpublish instead.
        </p>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={btn}>
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await deletePost(post.id);
                if (res?.error) setError(res.error);
              })
            }
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-destructive px-5 text-sm font-medium text-white hover:bg-destructive/90 disabled:opacity-50"
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="size-4" aria-hidden="true" />
            )}
            Delete article
          </button>
        </div>
      </div>
    </Dialog>
  );
}

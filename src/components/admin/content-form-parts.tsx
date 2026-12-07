// src/components/admin/content-form-parts.tsx
// Pieces shared by the article and solution forms: labelled field, the Status card with
// Publish / Save draft / Unpublish, and the cover photo picker.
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
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  MAX_UPLOAD_BYTES,
  type UploadTicketFields,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { Dialog } from "./dialog";
import { btn, input, primary } from "./styles";
import { thumbUrl } from "./thumb";

export type GetTicket = () => Promise<UploadTicketFields | { error: string }>;

/** What the last save did, for the confirmation line. */
export type SavedKind = "draft" | "published" | "unpublished" | "updated";

export function Field({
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

/** Publish / Save draft (drafts) or Save changes / Unpublish (published), plus the outcome. */
export function StatusCard({
  published,
  pending,
  error,
  saved,
  savedText,
  created,
  dirty,
  viewHref,
}: {
  published: boolean;
  pending: boolean;
  error?: string;
  saved?: SavedKind;
  savedText: Record<SavedKind, string>;
  /** Just created (shows a confirmation until something changes). */
  created?: boolean;
  dirty: boolean;
  /** Public page, shown while published. */
  viewHref?: string;
}) {
  const spinner = pending ? (
    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
  ) : null;
  const done = (text: string) => (
    <output className="flex items-start gap-1.5 text-sm text-emerald-700">
      <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {text}
    </output>
  );
  return (
    <section className="space-y-3 rounded-2xl border bg-background p-5 shadow-xs">
      <div className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 flex items-center justify-between gap-2">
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
      <button
        type="submit"
        name="intent"
        value={published ? "save" : "publish"}
        disabled={pending}
        className={cn(primary, "w-full justify-center")}
      >
        {spinner}
        {published ? "Save changes" : "Publish"}
      </button>
      <button
        type="submit"
        name="intent"
        value={published ? "unpublish" : "save"}
        disabled={pending}
        className={cn(btn, "h-10 w-full justify-center")}
      >
        {published ? "Unpublish" : "Save draft"}
      </button>
      {error && !pending ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : saved && !pending ? (
        done(savedText[saved])
      ) : created && !dirty ? (
        done(published ? savedText.published : savedText.draft)
      ) : dirty ? (
        <p className="text-xs text-amber-700">Unsaved changes</p>
      ) : null}
      {published && viewHref ? (
        <Link
          href={viewHref}
          target="_blank"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          View on the website
        </Link>
      ) : null}
    </section>
  );
}

/** Cover photo: upload, paste a link or remove. Value goes in the "coverImage" field. */
export function CoverField({
  value,
  error,
  hint,
  getTicket,
  onChange,
  onUploaded,
}: {
  value: string;
  error?: string;
  hint: string;
  getTicket: GetTicket;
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
      <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
        Cover photo (optional)
      </h2>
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
        {error ?? status ?? hint}
      </p>
    </section>
  );
}

/** Keeps the browser from leaving with unsaved changes. */
export function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

/** Admin-only delete confirmation; `onDelete` redirects on success or returns an error. */
export function DeleteDialog({
  title,
  children,
  onDelete,
  onClose,
}: {
  /** Also the button label, e.g. "Delete article". */
  title: string;
  children: ReactNode;
  onDelete: () => Promise<{ error?: string } | undefined>;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="space-y-4">
        {children}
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
                const res = await onDelete();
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
            {title}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

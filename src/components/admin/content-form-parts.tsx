// src/components/admin/content-form-parts.tsx
// Pieces shared by the forms of the website's pages: labelled field, the cover photo picker,
// unsaved changes and deleting.
"use client";

import { ImagePlus, Link2, Loader2, Trash2, X } from "lucide-react";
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
import { btn, input } from "./styles";
import { thumbUrl } from "./thumb";

export type GetTicket = () => Promise<UploadTicketFields | { error: string }>;

export function Field({
  id,
  label,
  error,
  hint,
  action,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  /** At the end of the label's line, e.g. "New brand". */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5" data-invalid={error ? true : undefined}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium">
          {label}
        </label>
        {action}
      </div>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

type CoverProps = {
  value: string;
  error?: string;
  hint: string;
  getTicket: GetTicket;
  onChange: (url: string) => void;
  onUploaded: (url: string) => void;
};

/** Cover photo: upload, paste a link or remove. Value goes in the "coverImage" field. */
export function CoverPhoto({
  value,
  error,
  hint,
  wide,
  whole,
  getTicket,
  onChange,
  onUploaded,
}: CoverProps & {
  /** The photo beside its buttons, for a section across the page. */
  wide?: boolean;
  /** Shown whole instead of filling the box, for instruments without a background. */
  whole?: boolean;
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
    <div
      className={
        wide
          ? "grid gap-5 sm:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] sm:items-center"
          : "space-y-3"
      }
    >
      <input type="hidden" name="coverImage" value={value} />
      <div
        className={cn(
          "grid place-items-center overflow-hidden rounded-lg border bg-muted/30",
          whole ? "aspect-[3/2]" : "aspect-[16/9]",
        )}
      >
        {value && !broken ? (
          // biome-ignore lint/performance/noImgElement: admin preview of any image source
          <img
            src={thumbUrl(value, 640)}
            alt=""
            onError={() => setBroken(true)}
            className={cn(
              "size-full",
              whole ? "object-contain p-3" : "object-cover",
            )}
          />
        ) : (
          <span className="px-4 text-center text-xs text-muted-foreground">
            {broken ? "This image can't be loaded." : "No photo yet"}
          </span>
        )}
      </div>
      <div className="space-y-3">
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
            className={cn(btn, !wide && "flex-1")}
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
            aria-label="Photo link"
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
      </div>
    </div>
  );
}

/**
 * Photos uploaded while the form was open: those that aren't in what was saved are deleted
 * again. Returns what to call after each upload.
 */
export function useUploads(
  state: { ok?: boolean },
  used: string[],
  discard: (urls: string[]) => Promise<void>,
) {
  const uploaded = useRef<string[]>([]);
  const handled = useRef(state);
  useEffect(() => {
    if (handled.current === state) return;
    handled.current = state;
    if (!state.ok) return;
    const unused = uploaded.current.filter((u) => !used.includes(u));
    uploaded.current = [];
    if (unused.length) void discard(unused);
  }, [state, used, discard]);
  return (url: string) => {
    uploaded.current.push(url);
  };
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

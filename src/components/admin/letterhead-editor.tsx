// src/components/admin/letterhead-editor.tsx
// Settings: upload the letterhead artwork that letterhead PDFs are printed on.
"use client";

import { Loader2 } from "lucide-react";
import { type ReactNode, useRef, useState, useTransition } from "react";
import {
  getLetterheadTicket,
  setLetterhead,
} from "@/lib/admin/settings-actions";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { btn } from "./styles";

/** A4 is 297 mm tall. */
const share = (mm: number) => `${Math.min(50, (mm / 297) * 100)}%`;

export function LetterheadEditor({
  url,
  top,
  bottom,
  children,
}: {
  url: string | null;
  /** The parts kept clear, in mm. */
  top: number;
  bottom: number;
  /** Below the upload buttons. */
  children?: ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, start] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = (file: File) =>
    start(async () => {
      setError(null);
      try {
        if (!file.type.startsWith("image/"))
          throw new Error("Choose an image file.");
        if (file.size > MAX_UPLOAD_BYTES)
          throw new Error("The image is over 10 MB.");
        const ticket = await getLetterheadTicket();
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        setStatus("Saving…");
        const saved = await setLetterhead(res.secure_url);
        if (saved.error) throw new Error(saved.error);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
      }
      setStatus(null);
    });

  const remove = () =>
    start(async () => {
      setError(null);
      const res = await setLetterhead(null);
      if (res.error) setError(res.error);
    });

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="relative aspect-[1/1.414] w-48 shrink-0 overflow-hidden rounded-md border bg-white shadow-sm">
        {url ? (
          // biome-ignore lint/performance/noImgElement: a small Cloudinary preview
          <img
            src={letterheadImageUrl(url, 400)}
            alt="Letterhead"
            className="size-full object-contain"
          />
        ) : (
          <span className="grid size-full place-items-center p-2 text-center text-xs text-muted-foreground">
            Built-in design
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 border-b border-dashed border-primary/50 bg-primary/10"
          style={{ height: share(top) }}
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 border-t border-dashed border-primary/50 bg-primary/10"
          style={{ height: share(bottom) }}
        />
        {busy ? (
          <span className="absolute inset-0 grid place-items-center bg-background/70">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1 basis-72 space-y-2">
        <p className="text-sm font-medium">Picture of your pad</p>
        <p
          className={cn(
            "text-xs",
            error ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {error ??
            status ??
            "The whole A4 page, upright, with the middle blank. JPG, PNG or WebP, up to 10 MB. It's saved as soon as it's uploaded."}
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            ref={ref}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) save(f);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => ref.current?.click()}
            className={btn}
          >
            {url ? "Replace image" : "Upload image"}
          </button>
          {url ? (
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className={cn(btn, "text-muted-foreground")}
            >
              Remove
            </button>
          ) : null}
        </div>
        {children ? <div className="border-t pt-5 mt-5">{children}</div> : null}
      </div>
    </div>
  );
}

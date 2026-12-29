// src/components/admin/settings/letterhead-editor.tsx
// Settings: upload the letterhead artwork that letterhead PDFs are printed on.
"use client";

import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import {
  ImageButton,
  UploadNote,
  useImageUpload,
} from "@/components/admin/shared/forms/image-upload";
import { btn } from "@/components/admin/shared/styles";
import {
  getLetterheadTicket,
  setLetterhead,
} from "@/lib/admin/settings/settings-actions";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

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
  const { busy, status, error, upload, run } = useImageUpload(
    getLetterheadTicket,
    setLetterhead,
  );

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
        <UploadNote error={error} status={status}>
          The whole A4 page, upright, with the middle blank. JPG, PNG or WebP,
          up to 10 MB. It&apos;s saved as soon as it&apos;s uploaded.
        </UploadNote>
        <div className="flex flex-wrap gap-2">
          <ImageButton onFile={upload} disabled={busy}>
            {url ? "Replace image" : "Upload image"}
          </ImageButton>
          {url ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => setLetterhead(null))}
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

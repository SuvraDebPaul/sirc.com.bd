// src/components/admin/website/cover-photo.tsx
// The cover photo of an article, solution, service… : upload it, paste a link or remove it; and
// the clean-up of photos that were uploaded but not kept.
"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  ImageButton,
  ImageLink,
  UploadNote,
  useImageUpload,
} from "@/components/admin/shared/forms/image-upload";
import { btn } from "@/components/admin/shared/styles";
import { thumbUrl } from "@/components/admin/shared/thumb";
import type { GetTicket } from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";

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
  const [broken, setBroken] = useState(false);

  const use = (url: string) => {
    setBroken(false);
    onChange(url);
  };
  const image = useImageUpload(getTicket, (url) => {
    onUploaded(url);
    use(url);
  });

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
        <span className="flex gap-2">
          <ImageButton
            onFile={image.upload}
            busy={image.busy}
            icon={ImagePlus}
            className={cn(!wide && "flex-1")}
          >
            {value ? "Replace" : "Upload"}
          </ImageButton>
          {value ? (
            <button type="button" onClick={() => use("")} className={btn}>
              <X className="size-4" aria-hidden="true" />
              Remove
            </button>
          ) : null}
        </span>
        <ImageLink label="Photo link" onUse={use} />
        <UploadNote error={error ?? image.error} status={image.status}>
          {hint}
        </UploadNote>
      </div>
    </div>
  );
}

/**
 * Photos uploaded while the form was open: those that aren't in what was saved are deleted
 * again. `uploaded` is to be called after each upload, `uploads` tells which there were.
 */
export function useUploads(
  state: { ok?: boolean },
  used: string[],
  discard: (urls: string[]) => Promise<void>,
  /** From an earlier time the form was open. */
  before: string[] = [],
) {
  const uploaded = useRef(before);
  const handled = useRef(state);
  useEffect(() => {
    if (handled.current === state) return;
    handled.current = state;
    if (!state.ok) return;
    const unused = uploaded.current.filter((u) => !used.includes(u));
    uploaded.current = [];
    if (unused.length) void discard(unused);
  }, [state, used, discard]);
  return {
    uploaded: (url: string) => {
      uploaded.current = [...uploaded.current, url];
    },
    uploads: () => uploaded.current,
  };
}

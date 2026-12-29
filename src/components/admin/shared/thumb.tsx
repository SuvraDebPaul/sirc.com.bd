// src/components/admin/shared/thumb.tsx
// Small product photo for back-office lists. Photos that fail to load (dead or blocked
// links) show an icon instead of the browser's broken-image box.
"use client";

import { ImageOff } from "lucide-react";
import { useState } from "react";
import { isCloudinaryUrl, webUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

/** Asks Cloudinary for a small copy; other links are used as they are. */
export const thumbUrl = (url: string, width: number) =>
  isCloudinaryUrl(url)
    ? url.replace(
        "/image/upload/",
        `/image/upload/f_auto,q_auto,c_limit,w_${width}/`,
      )
    : webUrl(url);

export function Thumb({
  src,
  alt = "",
  width = 96,
  className,
  brokenLabel,
}: {
  src: string;
  alt?: string;
  width?: number;
  className?: string;
  /** Text under the icon when the photo can't load (larger thumbnails only). */
  brokenLabel?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <span
        className={cn(
          "grid size-full place-content-center justify-items-center gap-1 text-center text-xs text-muted-foreground",
          className,
        )}
        title="This photo can't be loaded"
      >
        <ImageOff className="size-4" aria-hidden="true" />
        {brokenLabel ? <span>{brokenLabel}</span> : null}
      </span>
    );
  }
  return (
    // biome-ignore lint/performance/noImgElement: back-office thumbnail; next/image adds nothing here
    <img
      src={thumbUrl(src, width)}
      alt={alt}
      loading="lazy"
      onError={() => setBroken(true)}
      className={cn("size-full object-contain", className)}
    />
  );
}

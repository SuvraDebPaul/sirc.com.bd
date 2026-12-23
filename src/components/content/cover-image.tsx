// src/components/content/cover-image.tsx
// The large cover at the top of an article, service, solution, industry or activity.
// It's the first thing on screen, so it loads early and in the size the screen needs.
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

const WIDTHS = [640, 960, 1280, 1600];

const at = (src: string, width: number) =>
  cloudinaryLoader({ src, width, quality: undefined });

export function CoverImage({
  src,
  alt,
  className,
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  if (!src) return null;
  const sized = isCloudinaryUrl(src);
  return (
    // biome-ignore lint/performance/noImgElement: sized by Cloudinary (srcSet)
    <img
      src={sized ? at(src, 1280) : src}
      srcSet={
        sized ? WIDTHS.map((w) => `${at(src, w)} ${w}w`).join(", ") : undefined
      }
      sizes="(min-width: 1024px) 64vw, 92vw"
      alt={alt}
      width={1600}
      height={900}
      fetchPriority="high"
      className={cn(
        "aspect-[16/9] w-full rounded-2xl border bg-muted/30 object-cover",
        className,
      )}
    />
  );
}

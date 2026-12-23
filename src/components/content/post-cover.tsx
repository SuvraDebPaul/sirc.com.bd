// src/components/content/post-cover.tsx
// An article's cover on a card, in the size the card needs. The title next to it says what
// it shows, so the picture itself is decorative here.
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

const at = (src: string, width: number) =>
  isCloudinaryUrl(src)
    ? cloudinaryLoader({ src, width, quality: undefined })
    : src;

export function PostCover({
  src,
  className,
}: {
  src: string | null;
  className?: string;
}) {
  if (!src) return null;
  return (
    <span className={cn("block border-b bg-muted/30", className)}>
      {/* biome-ignore lint/performance/noImgElement: sized by Cloudinary (srcSet) */}
      <img
        src={at(src, 640)}
        srcSet={`${at(src, 480)} 480w, ${at(src, 800)} 800w`}
        sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
        alt=""
        width={1600}
        height={900}
        loading="lazy"
        decoding="async"
        className="aspect-[16/9] w-full object-cover"
      />
    </span>
  );
}

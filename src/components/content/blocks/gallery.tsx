// src/components/content/blocks/gallery.tsx
// Photos beside each other: in an article, and on the Gallery page. Pressing one opens it large.
import type { BlockAttrs } from "@/lib/content/blocks";
import type { GalleryPhoto } from "@/lib/content/photos";
import { photoUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";
import { BlockLink } from "./block-link";

export function PhotoTile({
  photo,
  about = "",
  still,
}: {
  photo: GalleryPhoto;
  /** What it's a photo of, when it has no caption. */
  about?: string;
  still?: boolean;
}) {
  return (
    <figure>
      <BlockLink
        href={photoUrl(photo.url, 1920)}
        still={still}
        className="group block overflow-hidden rounded-xl border bg-muted/30"
      >
        {/* biome-ignore lint/performance/noImgElement: Cloudinary resizes these; next/image's loader can't cross to the client here */}
        <img
          src={photoUrl(photo.url, 640)}
          alt={photo.caption || about}
          loading="lazy"
          className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-105"
        />
        <span className="sr-only">(opens the full-size photo)</span>
      </BlockLink>
      {photo.caption ? (
        <figcaption className="mt-1.5 text-sm leading-snug text-muted-foreground">
          {photo.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

const ACROSS: Record<BlockAttrs<"gallery">["across"], string> = {
  2: "",
  3: "@lg:grid-cols-3",
  4: "@lg:grid-cols-4",
};

export const GalleryBlock = ({
  photos,
  across,
  still,
}: BlockAttrs<"gallery"> & { still?: boolean }) => (
  <div className="@container">
    <div className={cn("grid grid-cols-2 gap-3", ACROSS[across])}>
      {photos.map((p) => (
        <PhotoTile key={p.url} photo={p} still={still} />
      ))}
    </div>
  </div>
);

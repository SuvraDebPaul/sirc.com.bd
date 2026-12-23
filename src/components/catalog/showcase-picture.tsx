// src/components/catalog/showcase-picture.tsx
// A ready-made line-up of instruments (config/showcase.ts) or, without one, a product photo
// whose white background blends into the tile behind it. Fills its box; never cropped.
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

export function ShowcasePicture({
  picture,
  photo,
  alt = "",
  sizes = "(min-width: 1024px) 20vw, 50vw",
  eager = false,
  className,
}: {
  /** From categoryPicture(), brandPicture() or pagePicture(). */
  picture: string | null;
  /** Product photo used when there is no ready-made picture. */
  photo?: string | null;
  /** Empty when the text beside it already says what it shows. */
  alt?: string;
  sizes?: string;
  /** The picture at the top of a page. */
  eager?: boolean;
  className?: string;
}) {
  const loading = eager
    ? ({ fetchPriority: "high" } as const)
    : ({ loading: "lazy", decoding: "async" } as const);
  if (picture)
    return (
      // biome-ignore lint/performance/noImgElement: two ready sizes, already compressed
      <img
        src={`${picture}.webp`}
        srcSet={`${picture}-sm.webp 520w, ${picture}.webp 1000w`}
        sizes={sizes}
        alt={alt}
        {...loading}
        className={cn("size-full object-contain", className)}
      />
    );
  if (!photo) return null;
  return (
    // biome-ignore lint/performance/noImgElement: resized by Cloudinary
    <img
      src={
        isCloudinaryUrl(photo)
          ? cloudinaryLoader({ src: photo, width: 480, quality: undefined })
          : photo
      }
      alt={alt}
      {...loading}
      className={cn("size-full object-contain mix-blend-multiply", className)}
    />
  );
}

/** The soft tinted ground the pictures stand on. */
export const pictureGround =
  "bg-linear-to-b from-[#faf3f1] via-[#f5e9e6] to-[#ecdad5]";

/** Picture beside the title of a page (the `image` of CatalogHero). */
export function HeroPicture({
  picture,
  photo,
  alt,
}: {
  picture: string | null;
  photo?: string | null;
  alt: string;
}) {
  if (!picture && !photo) return null;
  return (
    <ShowcasePicture
      picture={picture}
      photo={photo}
      alt={alt}
      eager
      sizes="(min-width: 1024px) 480px, 320px"
      className="mx-auto h-44 w-full sm:h-56 lg:h-72"
    />
  );
}

// src/app/(public)/gallery/page.tsx
// Photo albums, managed in the back office (/admin/gallery). Static; refreshed on save.
// Hidden from search engines until at least one album with photos is published.
import { Camera, ImageIcon } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { whatsappLink } from "@/config/site";
import { albumHref, getPublishedAlbums } from "@/lib/content/gallery";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { openGraph } from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const albums = await getPublishedAlbums();
  return {
    title: "Gallery",
    description:
      "Photos from SIRC Engineering's on-site testing, calibration lab, inspections and training.",
    alternates: { canonical: "/gallery" },
    ...(albums.length
      ? { openGraph: openGraph({ images: [albums[0].photos[0].url] }) }
      : { robots: { index: false, follow: true } }),
  };
}

const sized = (url: string, width: number) =>
  isCloudinaryUrl(url)
    ? cloudinaryLoader({ src: url, width, quality: undefined })
    : url;

export default async function GalleryPage() {
  const [albums, { contact }] = await Promise.all([
    getPublishedAlbums(),
    getSiteSettings(),
  ]);
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Gallery" }]}
        badge={
          <HeroIconBadge>
            <Camera />
          </HeroIconBadge>
        }
        eyebrow="Resources"
        title="Gallery"
        description="Our engineers at work: on site, in the lab and in training."
        chips={albums.map((a) => ({ label: a.title, href: albumHref(a.slug) }))}
        chipsLabel="Albums"
      />
      <Container className="space-y-14 py-12 lg:py-16">
        {albums.length ? (
          albums.map((album) => (
            <section
              key={album.slug}
              id={album.slug}
              aria-labelledby={`${album.slug}-title`}
              className="scroll-mt-28"
            >
              <h2
                id={`${album.slug}-title`}
                className="font-heading text-xl font-semibold tracking-tight sm:text-2xl"
              >
                {album.title}
              </h2>
              {album.summary ? (
                <p className="mt-2 max-w-3xl text-muted-foreground">
                  {album.summary}
                </p>
              ) : null}
              <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {album.photos.map((p) => (
                  <li key={p.url}>
                    <figure>
                      <a
                        href={sized(p.url, 1920)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group block overflow-hidden rounded-xl border bg-muted/30"
                      >
                        {/* biome-ignore lint/performance/noImgElement: Cloudinary resizes these; next/image's loader can't cross to the client here */}
                        <img
                          src={sized(p.url, 640)}
                          alt={p.caption || album.title}
                          loading="lazy"
                          className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="sr-only">
                          (opens the full-size photo)
                        </span>
                      </a>
                      {p.caption ? (
                        <figcaption className="mt-1.5 text-sm text-muted-foreground">
                          {p.caption}
                        </figcaption>
                      ) : null}
                    </figure>
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed bg-muted/40 text-muted-foreground/50"
                >
                  <ImageIcon className="size-7" aria-hidden="true" />
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              Photos coming soon.{" "}
              <a
                href={whatsappLink(
                  contact.whatsapp,
                  "Hello SIRC, I'd like to see photos of your work.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary hover:underline"
              >
                Ask us for examples
              </a>
            </p>
          </div>
        )}
      </Container>
    </>
  );
}

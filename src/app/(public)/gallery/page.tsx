// src/app/(public)/gallery/page.tsx
// Photo albums, managed in the back office (/admin/gallery). Static; refreshed on save.
// Hidden from search engines until at least one album with photos is published.
import { Camera } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { LinkCard } from "@/components/content/parts";
import { Container } from "@/components/layout/container";
import { pagePicture } from "@/config/showcase";
import { whatsappLink } from "@/config/site";
import { activityHref, getPublishedActivities } from "@/lib/content/activities";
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
  const [albums, activities, { contact }] = await Promise.all([
    getPublishedAlbums(),
    getPublishedActivities(),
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
        image={
          <HeroPicture
            picture={pagePicture("gallery")}
            alt="Thermal camera, vibration tester and power analyser"
          />
        }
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
          <div>
            <p className="max-w-2xl leading-relaxed text-muted-foreground">
              We are putting the photo albums together. Until then, read what
              each kind of job involves, or{" "}
              <a
                href={whatsappLink(
                  contact.whatsapp,
                  "Hello SIRC, I'd like to see photos of your work.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary hover:underline"
              >
                ask us for examples
              </a>
              .
            </p>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2">
              {activities.map((a) => (
                <li key={a.slug}>
                  <LinkCard
                    href={activityHref(a.slug)}
                    cover={a.coverImage}
                    eyebrow={a.kind || undefined}
                    title={a.title}
                    text={a.summary}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Container>
    </>
  );
}

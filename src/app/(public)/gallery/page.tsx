// src/app/(public)/gallery/page.tsx
// Albums come from config/menus/resources-menu.ts. Add `image` paths there (or a photos list
// here) once the business supplies its own photos; until then each album shows a placeholder.
import { Camera, ImageIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { resourcesMenu } from "@/config/menus/resources-menu";
import { whatsappLink } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Gallery",
  description:
    "Photos from SIRC Engineering's on-site testing, calibration lab, inspections and training.",
  alternates: { canonical: "/gallery" },
  // TODO: allow indexing once real photos are added
  robots: { index: false, follow: true },
};

export default async function GalleryPage() {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  const { albums } = resourcesMenu.gallery;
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
        chips={albums.map((a) => ({ label: a.title, href: a.href }))}
        chipsLabel="Albums"
      />
      <Container className="space-y-14 py-12 lg:py-16">
        {albums.map((album) => {
          const id = album.href.split("#")[1];
          return (
            <section
              key={album.href}
              id={id}
              aria-labelledby={`${id}-title`}
              className="scroll-mt-28"
            >
              <h2
                id={`${id}-title`}
                className="font-heading text-xl font-semibold tracking-tight sm:text-2xl"
              >
                {album.title}
              </h2>
              {album.image ? (
                <div className="relative mt-5 aspect-[16/7] overflow-hidden rounded-2xl border">
                  <Image
                    src={album.image}
                    alt={album.title}
                    fill
                    sizes="(min-width: 1280px) 1200px, 100vw"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed bg-muted/40 text-muted-foreground/50"
                    >
                      <ImageIcon className="size-7" aria-hidden="true" />
                    </div>
                  ))}
                  <p className="col-span-full text-sm text-muted-foreground">
                    Photos coming soon.{" "}
                    <a
                      href={whatsappUrl(
                        `Hello SIRC, I'd like to see photos of your ${album.title.toLowerCase()} work.`,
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
            </section>
          );
        })}
      </Container>
    </>
  );
}

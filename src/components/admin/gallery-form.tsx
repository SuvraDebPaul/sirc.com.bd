// src/components/admin/gallery-form.tsx
// Add or edit a photo album: its place on the Gallery page (/gallery#slug) and in the
// Resources menu. The first photo is the cover.
"use client";

import { useState, useTransition } from "react";
import { MAX_ALBUM_PHOTOS } from "@/config/gallery";
import type { AlbumForEdit } from "@/lib/admin/gallery";
import {
  discardAlbumImages,
  getAlbumImageTicket,
  saveAlbum,
} from "@/lib/admin/gallery-actions";
import { albumGaps } from "@/lib/content/gaps";
import { uploadToCloudinary } from "@/lib/images/upload-client";
import {
  AddressField,
  ContentForm,
  NameSection,
  useContentForm,
} from "./content-form";
import { type GridPhoto, movedTo, PhotoGrid, photoProblem } from "./photo-grid";
import { FormSection } from "./purchase-parts";

export function GalleryForm({
  album,
}: {
  /** Leave out to add one. */
  album?: AlbumForEdit;
}) {
  // A photo is in an album once, so its link tells them apart
  const [photos, setPhotos] = useState<GridPhoto[]>(
    () =>
      album?.photos.map((p) => ({ key: p.url, url: p.url, text: p.caption })) ??
      [],
  );
  const c = useContentForm({
    page: album,
    start: { name: album?.title, summary: album?.summary },
    photos: photos.map((p) => p.url),
    save: saveAlbum,
    discard: discardAlbumImages,
    ticket: getAlbumImageTicket,
  });
  const [progress, setProgress] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [uploading, start] = useTransition();
  const captions = photos.filter((p) => p.text.trim()).length;

  const change = (fn: (photos: GridPhoto[]) => GridPhoto[]) => {
    setPhotos(fn);
    c.touch();
  };
  const add = (url: string) =>
    change((all) =>
      all.length >= MAX_ALBUM_PHOTOS || all.some((p) => p.url === url)
        ? all
        : [...all, { key: url, url, text: "" }],
    );

  const upload = (files: File[]) =>
    start(async () => {
      setProblem("");
      const queue = files.slice(0, MAX_ALBUM_PHOTOS - photos.length);
      // One that fails doesn't keep the others out
      const failed: string[] = [];
      for (const [n, file] of queue.entries()) {
        const label =
          queue.length > 1
            ? `Uploading ${n + 1} of ${queue.length}`
            : "Uploading";
        setProgress(`${label}… 0%`);
        try {
          const wrong = photoProblem(file);
          if (wrong) throw new Error(wrong);
          const ticket = await c.getTicket();
          if ("error" in ticket) throw new Error(ticket.error);
          const { secure_url: url } = await uploadToCloudinary(
            file,
            ticket,
            (p) => setProgress(`${label}… ${p}%`),
          );
          c.uploaded(url);
          add(url);
        } catch (e) {
          failed.push(
            `${file.name}: ${e instanceof Error ? e.message : "didn't upload"}.`,
          );
        }
      }
      if (files.length > queue.length)
        failed.push(
          `${files.length - queue.length} left out: an album holds ${MAX_ALBUM_PHOTOS} photos.`,
        );
      setProblem(failed.join(" "));
      setProgress(null);
    });

  return (
    <ContentForm
      c={c}
      label="Album"
      fresh="New album"
      rows={[
        { label: "Photos", value: photos.length || "None" },
        {
          label: "With a caption",
          value: photos.length ? `${captions} of ${photos.length}` : "None",
        },
      ]}
      gaps={albumGaps({ summary: c.summary, photos: photos.length, captions })}
    >
      <NameSection
        c={c}
        title="Album"
        name={{ field: "title", label: "Title", max: 60 }}
        summary={{
          field: "summary",
          max: 240,
          hint: "One or two sentences under the title on the Gallery page.",
        }}
      />

      <div
        id={c.id("photos")}
        data-invalid={c.errors.photos ? true : undefined}
      >
        <FormSection
          title="Photos"
          description="In this order on the website. The first one is the cover in the Resources menu."
          actions={
            <span className="text-xs text-muted-foreground tabular-nums">
              {photos.length} of {MAX_ALBUM_PHOTOS}
            </span>
          }
        >
          <input
            type="hidden"
            name="photos"
            value={JSON.stringify(
              photos.map((p) => ({ url: p.url, caption: p.text })),
            )}
          />
          <PhotoGrid
            wide
            photos={photos}
            max={MAX_ALBUM_PHOTOS}
            words={{
              first: "Cover",
              makeFirst: "Make cover",
              text: "caption",
              placeholder: "Caption, e.g. Oil test at a substation",
              remove: "Remove photo",
            }}
            textMax={160}
            busy={uploading}
            progress={progress}
            error={problem || c.errors.photos}
            hint="Landscape photos look best. A photo you remove is deleted when you save."
            linkedNote="can disappear there"
            onFiles={upload}
            onLink={(url, done) => {
              if (!/^https:\/\/\S+$/.test(url)) {
                setProblem("Use a secure link starting with https://");
                return;
              }
              setProblem("");
              add(url);
              done();
            }}
            onMove={(from, to) => change((all) => movedTo(all, from, to))}
            onText={(key, text) =>
              change((all) =>
                all.map((p) => (p.key === key ? { ...p, text } : p)),
              )
            }
            onRemove={(i) => change((all) => all.filter((_, n) => n !== i))}
          />
        </FormSection>
      </div>

      <FormSection title="On the website">
        <AddressField
          c={c}
          base="/gallery#"
          max={60}
          warning="Changing it breaks links people have shared."
        />
      </FormSection>
    </ContentForm>
  );
}

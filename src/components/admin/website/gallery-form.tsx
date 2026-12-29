// src/components/admin/website/gallery-form.tsx
// Add or edit a photo album: its place on the Gallery page (/gallery#slug) and in the
// Resources menu. The first photo is the cover.
"use client";

import { useState, useTransition } from "react";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  type GridPhoto,
  movedTo,
  PhotoGrid,
} from "@/components/admin/shared/forms/photo-grid";
import { MAX_ALBUM_PHOTOS } from "@/config/gallery";
import type { AlbumForEdit } from "@/lib/admin/website/gallery";
import {
  discardAlbumImages,
  getAlbumImageTicket,
  saveAlbum,
} from "@/lib/admin/website/gallery-actions";
import { albumGaps } from "@/lib/content/gaps";
import { uploadImage } from "@/lib/images/upload-client";
import {
  AddressField,
  ContentForm,
  NameSection,
  useContentForm,
} from "./content-form";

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
        try {
          const { url } = await uploadImage(
            file,
            c.getTicket,
            setProgress,
            label,
          );
          c.uploaded(url);
          add(url);
        } catch (e) {
          const why = e instanceof Error ? e.message : "";
          failed.push(
            why.startsWith(file.name)
              ? why
              : `${file.name}: ${why || "didn't upload."}`,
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

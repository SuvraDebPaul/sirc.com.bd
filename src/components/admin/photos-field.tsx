// src/components/admin/photos-field.tsx
// A list of photos with captions: upload several at once (straight to Cloudinary), add by
// link, reorder, caption and remove. Posted as JSON [{ url, caption }] in `name`.
"use client";

import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Link2,
  Loader2,
  Trash2,
} from "lucide-react";
import { useRef, useState, useTransition } from "react";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import type { GetTicket } from "./content-form-parts";
import { btn, input } from "./taxonomy-forms";
import { thumbUrl } from "./thumb";

export type PhotoItem = { url: string; caption: string };
type Row = PhotoItem & { key: number };

const iconBtn =
  "grid size-7 place-items-center rounded-md bg-background/90 text-muted-foreground shadow-xs hover:text-foreground disabled:opacity-30";

export function PhotosField({
  name,
  initial,
  getTicket,
  onUploaded,
  onChange,
  error,
  max = 60,
}: {
  name: string;
  initial: PhotoItem[];
  getTicket: GetTicket;
  /** Every photo uploaded here, so unsaved ones can be deleted again. */
  onUploaded: (url: string) => void;
  onChange: () => void;
  error?: string;
  max?: number;
}) {
  const next = useRef(initial.length);
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((p, key) => ({ ...p, key })),
  );
  const [status, setStatus] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const full = rows.length >= max;

  const update = (fn: (rows: Row[]) => Row[]) => {
    setRows(fn);
    onChange();
  };
  const add = (url: string) =>
    update((rs) =>
      rs.some((r) => r.url === url) || rs.length >= max
        ? rs
        : [...rs, { url, caption: "", key: next.current++ }],
    );
  const move = (i: number, by: -1 | 1) =>
    update((rs) => {
      const copy = [...rs];
      [copy[i], copy[i + by]] = [copy[i + by], copy[i]];
      return copy;
    });

  const upload = (files: File[]) =>
    start(async () => {
      setStatus(null);
      const room = max - rows.length;
      const todo = files.slice(0, room);
      let done = 0;
      const failed: string[] = [];
      for (const file of todo) {
        try {
          if (!file.type.startsWith("image/")) throw new Error("not an image");
          if (file.size > MAX_UPLOAD_BYTES) throw new Error("over 10 MB");
          const ticket = await getTicket();
          if ("error" in ticket) throw new Error(ticket.error);
          const res = await uploadToCloudinary(file, ticket, (p) =>
            setStatus(`Uploading ${done + 1} of ${todo.length}… ${p}%`),
          );
          onUploaded(res.secure_url);
          add(res.secure_url);
          done++;
        } catch (e) {
          failed.push(
            `${file.name} (${e instanceof Error ? e.message : "failed"})`,
          );
        }
      }
      const skipped = files.length - todo.length;
      setStatus(
        [
          failed.length ? `Not uploaded: ${failed.join(", ")}.` : "",
          skipped ? `${skipped} left out: an album holds ${max} photos.` : "",
        ]
          .filter(Boolean)
          .join(" ") || null,
      );
    });

  const applyLink = () => {
    const url = link.trim();
    if (!/^https:\/\/\S+$/.test(url)) {
      setStatus("Use a secure link starting with https://");
      return;
    }
    add(url);
    setLink("");
    setStatus(null);
  };

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium">
        Photos ({rows.length}/{max})
      </legend>
      <input
        type="hidden"
        name={name}
        value={JSON.stringify(
          rows.map(({ url, caption }) => ({ url, caption })),
        )}
      />
      {rows.length ? (
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r, i) => (
            <li
              key={r.key}
              className="overflow-hidden rounded-xl border bg-muted/20"
            >
              <div className="relative aspect-[4/3] bg-muted/40">
                {/* biome-ignore lint/performance/noImgElement: admin preview of any image source */}
                <img
                  src={thumbUrl(r.url, 480)}
                  alt={r.caption || `Photo ${i + 1}`}
                  className="size-full object-cover"
                />
                {i === 0 ? (
                  <span className="absolute top-2 left-2 rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                    Cover
                  </span>
                ) : null}
                <span className="absolute top-2 right-2 flex gap-1">
                  <button
                    type="button"
                    aria-label={`Move photo ${i + 1} earlier`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                    className={iconBtn}
                  >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move photo ${i + 1} later`}
                    disabled={i === rows.length - 1}
                    onClick={() => move(i, 1)}
                    className={iconBtn}
                  >
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove photo ${i + 1}`}
                    onClick={() =>
                      update((rs) => rs.filter((x) => x.key !== r.key))
                    }
                    className={cn(iconBtn, "hover:text-destructive")}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </span>
              </div>
              <input
                aria-label={`Caption for photo ${i + 1}`}
                placeholder="Caption (optional)"
                value={r.caption}
                maxLength={160}
                onChange={(e) =>
                  update((rs) =>
                    rs.map((x) =>
                      x.key === r.key ? { ...x, caption: e.target.value } : x,
                    ),
                  )
                }
                className={cn(
                  input,
                  "h-9 rounded-none border-0 border-t bg-background",
                )}
              />
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          No photos yet. Upload several at once; the first one is the album
          cover.
        </p>
      )}
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/png,image/webp,image/avif,image/jpeg"
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) upload(files);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || full}
          onClick={() => fileRef.current?.click()}
          className={btn}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="size-4" aria-hidden="true" />
          )}
          Upload photos
        </button>
        <span className="flex min-w-60 flex-1 gap-2">
          <input
            type="url"
            aria-label="Photo link"
            placeholder="…or paste a link (https://)"
            value={link}
            disabled={full}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
            }}
            className={cn(input, "h-9 min-w-0 flex-1")}
          />
          <button
            type="button"
            disabled={!link.trim() || full}
            onClick={applyLink}
            className={btn}
            aria-label="Add this link"
          >
            <Link2 className="size-4" aria-hidden="true" />
          </button>
        </span>
      </div>
      <p
        role={error ? "alert" : "status"}
        className={cn(
          "text-xs",
          error ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {error ??
          status ??
          "JPEG, PNG or WebP up to 10 MB each. Landscape photos look best. Captions also describe the photo for screen readers."}
      </p>
    </fieldset>
  );
}

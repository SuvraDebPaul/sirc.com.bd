// src/components/admin/photo-grid.tsx
// Photos in the order they show, for a product and for a gallery album: upload or drop them,
// add one by link, drag them into place (or use the arrows), describe and remove them. What
// happens with them is up to the page around it.
"use client";

import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
} from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { MAX_UPLOAD_BYTES } from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { btn, input } from "./styles";
import { Thumb } from "./thumb";

export type GridPhoto = { key: string; url: string; text: string };

/** Why a file can't be uploaded. */
export const photoProblem = (file: File) =>
  !file.type.startsWith("image/")
    ? "isn't an image"
    : file.size > MAX_UPLOAD_BYTES
      ? "is over 10 MB"
      : undefined;

/** The same photo list with one of them in another place. */
export function movedTo<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

const iconBtn =
  "grid size-8 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-30";

export function PhotoGrid({
  photos,
  max,
  words,
  textMax,
  wide,
  uploads = true,
  busy,
  progress,
  error,
  hint,
  linkedNote,
  onFiles,
  onLink,
  onMove,
  onText,
  onRemove,
}: {
  photos: GridPhoto[];
  max: number;
  words: {
    /** On the first photo: "Main". */
    first: string;
    /** "Make main photo" */
    makeFirst: string;
    /** "description" */
    text: string;
    placeholder: string;
    /** "Delete photo" */
    remove: string;
  };
  textMax: number;
  /** Photos of work fill a landscape frame; products stand whole in a square. */
  wide?: boolean;
  /** False when the upload keys aren't set up. */
  uploads?: boolean;
  busy: boolean;
  /** "Uploading 2 of 5… 40%" */
  progress: string | null;
  error?: string | null;
  hint: string;
  /** What can go wrong with photos that are links to another website. */
  linkedNote: string;
  onFiles: (files: File[]) => void;
  /** Call `done` once it's added, to empty the box. */
  onLink: (url: string, done: () => void) => void;
  onMove: (from: number, to: number) => void;
  onText: (key: string, text: string) => void;
  onRemove: (index: number) => void;
}) {
  const [link, setLink] = useState("");
  const [over, setOver] = useState(false);
  // The photo being dragged, and the place it's above
  const [held, setHeld] = useState<number>();
  const [target, setTarget] = useState<number>();
  const list = useRef<HTMLUListElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const full = photos.length >= max;
  const canUpload = uploads && !busy && !full;
  const linked = photos.filter((p) => !isCloudinaryUrl(p.url)).length;
  // Both entering and moving over a place have to say that something can be dropped there
  const takeFiles = (e: DragEvent) => {
    if (held !== undefined || !e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setOver(canUpload);
  };
  const takePhoto = (e: DragEvent, i: number) => {
    if (held === undefined) return;
    e.preventDefault();
    if (target !== i) setTarget(i);
  };
  const letGo = () => {
    setHeld(undefined);
    setTarget(undefined);
  };
  const add = () => {
    if (link.trim() && !busy) onLink(link.trim(), () => setLink(""));
  };

  return (
    <div className="space-y-4">
      <ul
        ref={list}
        // Files can be dropped anywhere among the photos
        onDragEnter={takeFiles}
        onDragOver={takeFiles}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const files = [...e.dataTransfer.files];
          if (held === undefined && canUpload && files.length) onFiles(files);
        }}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
      >
        {photos.map((p, i) => (
          <li
            key={p.key}
            onDragEnter={(e) => takePhoto(e, i)}
            onDragOver={(e) => takePhoto(e, i)}
            onDrop={() => {
              if (held !== undefined && held !== i) onMove(held, i);
              letGo();
            }}
            className={cn(
              "overflow-hidden rounded-xl border transition-[opacity,box-shadow]",
              held === i && "opacity-40",
              held !== undefined &&
                held !== i &&
                target === i &&
                "border-primary ring-4 ring-primary/15",
            )}
          >
            {/* The arrows below do the same without a mouse */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: a handle for the mouse only */}
            <div
              draggable={photos.length > 1}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                // Firefox only drags what has data
                e.dataTransfer.setData("text/plain", "");
                setHeld(i);
              }}
              onDragEnd={letGo}
              title={photos.length > 1 ? "Drag to another place" : undefined}
              className={cn(
                "relative bg-white",
                wide ? "aspect-[4/3]" : "aspect-square",
                photos.length > 1 && "cursor-grab active:cursor-grabbing",
              )}
            >
              <Thumb
                src={p.url}
                alt={p.text}
                width={wide ? 480 : 320}
                className={cn(
                  "pointer-events-none",
                  wide ? "object-cover" : "p-2",
                )}
                brokenLabel="Can’t load this photo. Remove it and upload a new one."
              />
              <span className="absolute top-2 left-2 flex gap-1 text-xs font-medium">
                {i === 0 ? (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-primary-foreground">
                    {words.first}
                  </span>
                ) : null}
                {isCloudinaryUrl(p.url) ? null : (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">
                    Link
                  </span>
                )}
              </span>
            </div>
            <div className="space-y-1 border-t p-2">
              <input
                data-photo-text
                aria-label={`Photo ${i + 1} ${words.text}`}
                placeholder={words.placeholder}
                value={p.text}
                maxLength={textMax}
                onChange={(e) => onText(p.key, e.target.value)}
                // Inside a form: Enter goes to the next photo instead of saving
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  list.current
                    ?.querySelectorAll<HTMLInputElement>("[data-photo-text]")
                    [i + 1]?.focus();
                }}
                className={cn(input, "h-8 px-2 text-xs shadow-none")}
              />
              <div className="flex items-center">
                <button
                  type="button"
                  className={iconBtn}
                  disabled={i === 0}
                  onClick={() => onMove(i, i - 1)}
                  aria-label={`Move photo ${i + 1} earlier`}
                  title="Move earlier"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  disabled={i === photos.length - 1}
                  onClick={() => onMove(i, i + 1)}
                  aria-label={`Move photo ${i + 1} later`}
                  title="Move later"
                >
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  disabled={i === 0}
                  onClick={() => onMove(i, 0)}
                  aria-label={`${words.makeFirst}: photo ${i + 1}`}
                  title={words.makeFirst}
                >
                  <Star className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={cn(
                    iconBtn,
                    "ml-auto hover:bg-destructive/5 hover:text-destructive",
                  )}
                  disabled={busy}
                  onClick={() => onRemove(i)}
                  aria-label={`${words.remove} ${i + 1}`}
                  title={words.remove}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </li>
        ))}
        {full ? null : (
          <li className={photos.length ? undefined : "col-span-full"}>
            <button
              type="button"
              disabled={!canUpload}
              onClick={() => fileRef.current?.click()}
              className={cn(
                "grid size-full min-h-40 place-content-center justify-items-center gap-1.5 rounded-xl border border-dashed border-foreground/25 px-4 py-6 text-center text-sm outline-none transition-colors hover:border-primary/50 hover:bg-primary/[0.03] focus-visible:ring-4 focus-visible:ring-primary/15 disabled:pointer-events-none",
                !uploads && "opacity-60",
                over && "border-primary bg-primary/[0.05]",
              )}
            >
              {progress ? (
                <Loader2
                  className="size-5 animate-spin text-muted-foreground"
                  aria-hidden="true"
                />
              ) : (
                <ImagePlus
                  className="size-5 text-muted-foreground"
                  aria-hidden="true"
                />
              )}
              <span className="font-medium">{progress ?? "Upload photos"}</span>
              <span className="text-xs text-muted-foreground">
                Click, or drop them here
              </span>
            </button>
          </li>
        )}
      </ul>
      <input
        ref={fileRef}
        type="file"
        aria-label="Photos to upload"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />

      <p
        role={error ? "alert" : "status"}
        className={cn(
          error ? "text-sm text-destructive" : "text-xs text-muted-foreground",
        )}
      >
        {error ||
          (uploads
            ? `JPG, PNG, WebP or AVIF, up to 10 MB each. ${hint}`
            : "Uploading isn't set up yet (Cloudinary keys missing). You can still add photos by link.")}
      </p>
      {linked ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-[13px] text-amber-950">
          {photos.length === 1
            ? `This photo is a link to another website. It ${linkedNote}. Upload your own when you have it.`
            : `${linked === photos.length ? "These photos are links to another website." : "Photos marked “Link” come from another website."} They ${linkedNote}. Upload your own when you have them.`}
        </p>
      ) : null}

      {full ? null : (
        <details className="text-sm">
          <summary className="w-fit cursor-pointer rounded text-[13px] font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/60">
            Add a photo by link instead
          </summary>
          <div className="mt-3 flex max-w-xl gap-2">
            <input
              type="url"
              aria-label="Photo link"
              placeholder="https://"
              value={link}
              onChange={(e) => {
                // Nothing to save until it's added
                e.stopPropagation();
                setLink(e.target.value);
              }}
              onKeyDown={(e) => {
                // Enter adds the photo instead of saving the form
                if (e.key !== "Enter") return;
                e.preventDefault();
                add();
              }}
              className={cn(input, "h-9 min-w-0 flex-1")}
            />
            <button
              type="button"
              disabled={!link.trim() || busy}
              onClick={add}
              className={btn}
            >
              Add
            </button>
          </div>
        </details>
      )}
    </div>
  );
}

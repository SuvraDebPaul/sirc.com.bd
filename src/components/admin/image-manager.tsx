// src/components/admin/image-manager.tsx
// Product photos: upload (straight from the browser to Cloudinary), add by link,
// reorder, set the main photo, describe and delete. Staff may delete photos.
"use client";

import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Images,
  Link2,
  Loader2,
  Star,
  Trash2,
} from "lucide-react";
import { useRef, useState, useTransition } from "react";
import {
  addProductImage,
  deleteProductImage,
  getUploadTicket,
  updateProductImages,
} from "@/lib/admin/product-actions";
import { uploadToCloudinary } from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { btn, primary } from "./styles";
import { Thumb } from "./thumb";

export type ManagedImage = {
  id: string;
  url: string;
  alt: string | null;
};

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_IMAGES = 12;

const iconBtn =
  "grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30";

export function ImageManager({
  productId,
  images,
  uploadsEnabled,
}: {
  productId: string;
  images: ManagedImage[];
  uploadsEnabled: boolean;
}) {
  // Local copy for reordering and alt text; the parent remounts this when photos change
  const [list, setList] = useState(
    images.map((i) => ({ ...i, alt: i.alt ?? "" })),
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirm, confirmDialog] = useConfirm();
  const full = list.length >= MAX_IMAGES;

  const run = (fn: () => Promise<void>) =>
    start(async () => {
      setError(null);
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
      setProgress(null);
    });

  const check = (res: { error?: string; ok?: boolean } | undefined) => {
    if (res?.error) throw new Error(res.error);
  };

  const upload = (files: File[]) =>
    run(async () => {
      const room = MAX_IMAGES - list.length;
      const queue = files.slice(0, room);
      if (files.length > room)
        setError(`Only ${room} more photo${room === 1 ? "" : "s"} fit.`);
      for (const [n, file] of queue.entries()) {
        if (!file.type.startsWith("image/"))
          throw new Error(`${file.name} isn't an image.`);
        if (file.size > MAX_BYTES)
          throw new Error(`${file.name} is over 10 MB.`);
        const ticket = await getUploadTicket(productId);
        if ("error" in ticket) throw new Error(ticket.error);
        const label =
          queue.length > 1
            ? `Uploading ${n + 1} of ${queue.length}`
            : "Uploading";
        setProgress(`${label}… 0%`);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setProgress(`${label}… ${p}%`),
        );
        setProgress("Saving…");
        check(
          await addProductImage(productId, {
            url: res.secure_url,
            publicId: res.public_id,
          }),
        );
      }
    });

  const addLink = () =>
    run(async () => {
      check(await addProductImage(productId, { url: link }));
      setLink("");
    });

  const move = (i: number, j: number) => {
    if (j < 0 || j >= list.length) return;
    const copy = [...list];
    const [item] = copy.splice(i, 1);
    copy.splice(j, 0, item);
    setList(copy);
    setDirty(true);
  };

  return (
    // Photo edits are saved separately: keep them from marking the product form unsaved
    <section
      className="rounded-2xl border bg-background shadow-xs"
      onChange={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b bg-muted/20 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/15"
          >
            <Images className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="font-heading text-sm font-semibold">
              Photos{" "}
              <span className="font-normal text-muted-foreground tabular-nums">
                {list.length}/{MAX_IMAGES}
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              The first photo is the main one. Saved straight away, apart from
              order and descriptions.
            </p>
          </div>
        </div>
        {dirty ? (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(async () => {
                check(
                  await updateProductImages(
                    productId,
                    list.map(({ id, alt }) => ({ id, alt })),
                  ),
                );
                setDirty(false);
              })
            }
            className={primary}
          >
            Save photo order
          </button>
        ) : null}
      </div>

      <div className="space-y-4 p-5">
        {list.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {list.map((img, i) => (
              <li key={img.id} className="overflow-hidden rounded-xl border">
                <div className="relative aspect-square bg-white">
                  <Thumb
                    src={img.url}
                    alt={img.alt}
                    width={320}
                    className="p-2"
                    brokenLabel="Can’t load this photo. Delete it and upload a new one."
                  />
                  {i === 0 ? (
                    <span className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                      Main
                    </span>
                  ) : null}
                </div>
                <div className="space-y-1.5 border-t p-2">
                  <input
                    aria-label={`Photo ${i + 1} description`}
                    placeholder="Describe the photo"
                    value={img.alt}
                    maxLength={200}
                    onChange={(e) => {
                      const alt = e.target.value;
                      setList((l) =>
                        l.map((x) => (x.id === img.id ? { ...x, alt } : x)),
                      );
                      setDirty(true);
                    }}
                    // Inside the product form: Enter must not submit it
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.preventDefault();
                    }}
                    className="h-8 w-full rounded-md border bg-background px-2 text-xs outline-none focus-visible:border-ring"
                  />
                  <div className="flex items-center">
                    <button
                      type="button"
                      className={iconBtn}
                      disabled={i === 0}
                      onClick={() => move(i, i - 1)}
                      aria-label="Move earlier"
                    >
                      <ArrowLeft className="size-4" />
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      disabled={i === list.length - 1}
                      onClick={() => move(i, i + 1)}
                      aria-label="Move later"
                    >
                      <ArrowRight className="size-4" />
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      disabled={i === 0}
                      onClick={() => move(i, 0)}
                      aria-label="Make main photo"
                      title="Make main photo"
                    >
                      <Star className="size-4" />
                    </button>
                    <button
                      type="button"
                      className={cn(
                        iconBtn,
                        "ml-auto hover:bg-destructive/10 hover:text-destructive",
                      )}
                      disabled={pending}
                      onClick={async () => {
                        if (
                          await confirm({
                            title: "Delete photo",
                            message: i
                              ? `This permanently deletes photo ${i + 1} of ${list.length}.`
                              : "This permanently deletes the main photo.",
                            details: i
                              ? undefined
                              : [
                                  list.length > 1
                                    ? "The next photo becomes the main one."
                                    : "The product will have no photo until you add one.",
                                ],
                            irreversible: true,
                            confirmLabel: "Delete photo",
                            tone: "danger",
                          })
                        ) {
                          run(async () =>
                            check(await deleteProductImage(img.id)),
                          );
                        }
                      }}
                      aria-label="Delete photo"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No photos yet. The first photo is the one shown in listings.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            hidden
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length) upload(files);
            }}
          />
          <button
            type="button"
            disabled={!uploadsEnabled || pending || full}
            onClick={() => fileRef.current?.click()}
            className={btn}
          >
            {progress ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="size-4" aria-hidden="true" />
            )}
            Upload photos
          </button>
          <span className="flex min-w-0 flex-1 gap-2 sm:max-w-md">
            <input
              type="url"
              aria-label="Photo link"
              placeholder="…or paste an image link (https://)"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                // Inside the product form: Enter adds the photo instead of saving the product
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (link.trim() && !pending && !full) addLink();
                }
              }}
              className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring"
            />
            <button
              type="button"
              disabled={!link.trim() || pending || full}
              onClick={addLink}
              className={btn}
            >
              <Link2 className="size-4" aria-hidden="true" />
              Add
            </button>
          </span>
        </div>

        <p
          role={error ? "alert" : "status"}
          className={cn(
            "text-sm",
            error ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {error ??
            progress ??
            (uploadsEnabled
              ? "JPG, PNG, WebP or AVIF, up to 10 MB each. Square photos on a white background look best."
              : "Uploading isn't set up yet (Cloudinary keys missing). You can still add photos by link.")}
        </p>
        {dirty ? (
          <p className="text-sm text-amber-700">
            Photo order or descriptions changed. Save them with “Save photo
            order”.
          </p>
        ) : null}
      </div>
      {confirmDialog}
    </section>
  );
}

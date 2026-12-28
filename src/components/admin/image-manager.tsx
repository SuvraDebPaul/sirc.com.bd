// src/components/admin/image-manager.tsx
// Product photos: upload or drop them (they go straight from the browser to Cloudinary), add
// one by link, reorder, set the main photo, describe and delete. Staff may delete photos.
"use client";

import { useState, useTransition } from "react";
import {
  addProductImage,
  deleteProductImage,
  getUploadTicket,
  updateProductImages,
} from "@/lib/admin/product-actions";
import { uploadToCloudinary } from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { movedTo, PhotoGrid, photoProblem } from "./photo-grid";
import { FormSection } from "./purchase-parts";
import { primary } from "./styles";

export type ManagedImage = {
  id: string;
  url: string;
  alt: string | null;
};

const MAX_IMAGES = 12;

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
    images.map((i) => ({ key: i.id, url: i.url, text: i.alt ?? "" })),
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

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
        const problem = photoProblem(file);
        if (problem) throw new Error(`${file.name} ${problem}.`);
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

  const remove = async (i: number) => {
    const sure = await confirm({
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
    });
    if (sure) run(async () => check(await deleteProductImage(list[i].key)));
  };

  return (
    // Photo edits are saved separately: keep them from marking the product form unsaved
    <div onChange={(e) => e.stopPropagation()}>
      <FormSection
        title="Photos"
        description="Saved straight away. The first one is the main photo."
        actions={
          dirty ? (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  check(
                    await updateProductImages(
                      productId,
                      list.map((p) => ({ id: p.key, alt: p.text })),
                    ),
                  );
                  setDirty(false);
                })
              }
              className={cn(primary, "h-9 px-4")}
            >
              Save order and descriptions
            </button>
          ) : (
            <span className="text-xs text-muted-foreground tabular-nums">
              {list.length} of {MAX_IMAGES}
            </span>
          )
        }
      >
        <PhotoGrid
          photos={list}
          max={MAX_IMAGES}
          words={{
            first: "Main",
            makeFirst: "Make main photo",
            text: "description",
            placeholder: "Describe the photo",
            remove: "Delete photo",
          }}
          textMax={200}
          uploads={uploadsEnabled}
          busy={pending}
          progress={progress}
          error={error}
          hint="Square photos on a white background look best."
          linkedNote="can disappear there, and may not print on quotations"
          onFiles={upload}
          onLink={(url, done) =>
            run(async () => {
              check(await addProductImage(productId, { url }));
              done();
            })
          }
          onMove={(from, to) => {
            setList(movedTo(list, from, to));
            setDirty(true);
          }}
          onText={(key, text) => {
            setList((l) => l.map((p) => (p.key === key ? { ...p, text } : p)));
            setDirty(true);
          }}
          onRemove={remove}
        />
      </FormSection>
      {confirmDialog}
    </div>
  );
}

// src/components/admin/letterhead-editor.tsx
// Settings: upload the letterhead artwork that letterhead PDFs are printed on.
"use client";

import { FileImage, Loader2, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import {
  getLetterheadTicket,
  setLetterhead,
} from "@/lib/admin/settings-actions";
import { letterheadImageUrl } from "@/lib/images/cloudinary-url";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { btn } from "./styles";

export function LetterheadEditor({ url }: { url: string | null }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, start] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = (file: File) =>
    start(async () => {
      setError(null);
      try {
        if (!file.type.startsWith("image/"))
          throw new Error("Choose an image file.");
        if (file.size > MAX_UPLOAD_BYTES)
          throw new Error("The image is over 10 MB.");
        const ticket = await getLetterheadTicket();
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        setStatus("Saving…");
        const saved = await setLetterhead(res.secure_url);
        if (saved.error) throw new Error(saved.error);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
      }
      setStatus(null);
    });

  const remove = () =>
    start(async () => {
      setError(null);
      const res = await setLetterhead(null);
      if (res.error) setError(res.error);
    });

  return (
    <div className="flex flex-wrap items-start gap-5 sm:col-span-2">
      <div className="relative aspect-[1/1.414] w-28 shrink-0 overflow-hidden rounded-md border bg-white shadow-sm">
        {url ? (
          // biome-ignore lint/performance/noImgElement: a small Cloudinary preview
          <img
            src={letterheadImageUrl(url, 240)}
            alt="Letterhead"
            className="size-full object-contain"
          />
        ) : (
          <span className="grid size-full place-items-center p-2 text-center text-[11px] text-muted-foreground">
            Built-in design
          </span>
        )}
        {busy ? (
          <span className="absolute inset-0 grid place-items-center bg-background/70">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium">Letterhead image</p>
        <p
          className={cn(
            "text-xs",
            error ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {error ??
            status ??
            "The full A4 page of your letterhead: logo, side bar and footer, with the middle blank. Printed behind every page of “Letterhead” PDFs; “Pad print” PDFs leave it out. JPG, PNG or WebP in portrait A4 shape, up to 10 MB."}
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            ref={ref}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) save(f);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => ref.current?.click()}
            className={btn}
          >
            <FileImage className="size-4" aria-hidden="true" />
            {url ? "Replace image" : "Upload image"}
          </button>
          {url ? (
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className={cn(btn, "text-muted-foreground")}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Remove
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// src/components/admin/private-file.tsx
// One private file on a form (a customer's PO, a supplier's bill, an expense receipt). It's
// picked first and uploaded when the form is saved, so nothing is stored if the form is
// closed. A failed save keeps the upload, so trying again doesn't send it twice.
"use client";

import { FileCheck2, FileUp, X } from "lucide-react";
import { useRef, useState } from "react";
import type { PoFile } from "@/lib/customer-po/po";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import type { GetTicket } from "./content-form-parts";
import { btn } from "./styles";

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

/** `field` is the form field the server reads the uploaded file from. */
export function usePrivateFile(getTicket: GetTicket, field: string) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const done = useRef<{ file: File; saved: PoFile } | null>(null);

  const pick = (f: File | null) => {
    setError(null);
    if (f && !ACCEPT.split(",").includes(f.type))
      return setError("Choose a PDF or a photo (JPG, PNG or WebP).");
    if (f && f.size > MAX_UPLOAD_BYTES)
      return setError("The file is over 10 MB.");
    setFile(f);
  };

  /** Uploads the picked file into the form data. False when the upload failed. */
  const addTo = async (data: FormData) => {
    if (!file) return true;
    setError(null);
    try {
      if (done.current?.file !== file) {
        setStatus("Uploading… 0%");
        const ticket = await getTicket();
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        done.current = {
          file,
          saved: {
            publicId: res.public_id,
            format: res.format,
            name: file.name.slice(-160),
          },
        };
      }
      data.set(field, JSON.stringify(done.current?.saved));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      return false;
    } finally {
      setStatus(null);
    }
  };
  return { file, pick, addTo, status, error };
}

export function PrivateFilePicker({
  label,
  upload,
  current,
}: {
  label: string;
  upload: ReturnType<typeof usePrivateFile>;
  /** Name of the file already saved. */
  current?: string | null;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const { file, pick, status, error } = upload;
  const Icon = file || current ? FileCheck2 : FileUp;
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      <input
        ref={ref}
        type="file"
        accept={ACCEPT}
        aria-label={label}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) pick(f);
        }}
      />
      <div className="flex items-center gap-3 rounded-lg border border-dashed px-3 py-2.5">
        <Icon
          className={cn(
            "size-5 shrink-0",
            file || current ? "text-emerald-600" : "text-muted-foreground",
          )}
          aria-hidden="true"
        />
        <p className="min-w-0 flex-1 truncate text-sm">
          {status ?? file?.name ?? current ?? (
            <span className="text-muted-foreground">
              PDF or photo, up to 10 MB
            </span>
          )}
        </p>
        {file && !status ? (
          <button
            type="button"
            onClick={() => pick(null)}
            aria-label="Don't use this file"
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          disabled={Boolean(status)}
          onClick={() => ref.current?.click()}
          className={cn(btn, "h-8 shrink-0 text-xs")}
        >
          {file || current ? "Replace" : "Choose file"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Only signed-in staff can open it. You can also add it later.
        </p>
      )}
    </div>
  );
}

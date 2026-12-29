// src/components/admin/shared/forms/image-upload.tsx
// Uploading one picture from a form (a cover, a logo, a signature, the letterhead): the button
// that picks it, how far it is, and the box to paste a link instead.
"use client";

import { Link2, type LucideIcon } from "lucide-react";
import { type ReactNode, useRef, useState, useTransition } from "react";
import { whatWentWrong } from "@/lib/forms/answered";
import {
  type GetTicket,
  IMAGE_TYPES,
  uploadImage,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { BusyIcon } from "../busy-icon";
import { btn, input } from "../styles";

type Saved = { error?: string } | undefined;

/** Uploads a picture and hands its address to `onUploaded`, which may save it. */
export function useImageUpload(
  getTicket: GetTicket | undefined,
  onUploaded: (url: string, file: File) => unknown,
) {
  const [busy, start] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = (work: () => unknown) =>
    start(async () => {
      setError(null);
      try {
        const res = (await work()) as Saved;
        if (res?.error) throw new Error(res.error);
      } catch (e) {
        setError(whatWentWrong(e));
      }
      setStatus(null);
    });
  return {
    busy,
    status,
    error,
    /** Something else with the picture, like removing it. */
    run,
    upload: (file: File) =>
      run(async () => {
        if (!getTicket) return;
        const { url } = await uploadImage(file, getTicket, setStatus);
        setStatus("Saving…");
        return onUploaded(url, file);
      }),
  };
}

/** A button that opens the file window for one picture. */
export function ImageButton({
  onFile,
  busy = false,
  disabled = busy,
  icon,
  className,
  children,
}: {
  onFile: (file: File) => void;
  /** Turns the icon into a spinner. */
  busy?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={IMAGE_TYPES}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => ref.current?.click()}
        className={cn(btn, className)}
      >
        <BusyIcon busy={busy} icon={icon} />
        {children}
      </button>
    </>
  );
}

/** Use a picture that's already on the web. */
export function ImageLink({
  label,
  onUse,
}: {
  /** "Photo link" */
  label: string;
  onUse: (url: string) => void;
}) {
  const [link, setLink] = useState("");
  const apply = () => {
    if (!link.trim()) return;
    onUse(link.trim());
    setLink("");
  };
  return (
    <span className="flex gap-2">
      <input
        type="url"
        aria-label={label}
        placeholder="…or paste a link (https://)"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
        }}
        className={cn(input, "h-9 min-w-0 flex-1")}
      />
      <button
        type="button"
        disabled={!link.trim()}
        onClick={apply}
        className={btn}
      >
        <Link2 className="size-4" aria-hidden="true" />
        Use
      </button>
    </span>
  );
}

/** Under the buttons: what went wrong, how far it is, or a hint. */
export const UploadNote = ({
  error,
  status,
  children,
}: {
  error?: string | null;
  status?: string | null;
  children: ReactNode;
}) => (
  <p
    role={error ? "alert" : "status"}
    className={cn(
      "text-xs",
      error ? "text-destructive" : "text-muted-foreground",
    )}
  >
    {error || status || children}
  </p>
);

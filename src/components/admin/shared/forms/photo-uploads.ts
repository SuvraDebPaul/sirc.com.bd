// src/components/admin/shared/forms/photo-uploads.ts
// Uploading several photos one after the other, for a PhotoGrid. One that fails doesn't keep the
// others out.
"use client";

import { useState, useTransition } from "react";
import { type GetTicket, uploadImage } from "@/lib/images/upload-client";

export function usePhotoUploads(
  getTicket: GetTicket,
  {
    max,
    what,
  }: {
    max: number;
    /** "an album" */
    what: string;
  },
) {
  const [progress, setProgress] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const upload = (
    files: File[],
    /** Photos there already. */
    count: number,
    onUploaded: (url: string) => void,
    onDone?: () => void,
  ) =>
    start(async () => {
      setProblem("");
      const queue = files.slice(0, max - count);
      const failed: string[] = [];
      for (const [n, file] of queue.entries()) {
        const label =
          queue.length > 1
            ? `Uploading ${n + 1} of ${queue.length}`
            : "Uploading";
        try {
          const { url } = await uploadImage(
            file,
            getTicket,
            setProgress,
            label,
          );
          onUploaded(url);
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
          `${files.length - queue.length} left out: ${what} holds ${max} photos.`,
        );
      setProblem(failed.join(" "));
      setProgress(null);
      onDone?.();
    });
  return {
    busy,
    progress,
    problem,
    upload,
    /** Whether a pasted link can be used; says so when it can't. */
    linkWorks: (url: string) => {
      const works = /^https:\/\/\S+$/.test(url);
      setProblem(works ? "" : "Use a secure link starting with https://");
      return works;
    },
  };
}

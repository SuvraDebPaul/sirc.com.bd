// src/lib/images/upload-client.ts
// Browser side of Cloudinary uploads: sends one file straight to Cloudinary with a
// short-lived signed ticket from the server, reporting progress.
import { answered } from "@/lib/forms/answered";

export type UploadTicketFields = {
  url: string;
  fields: Record<string, string>;
};

/** Asks the server for permission to upload one file. */
export type GetTicket = () => Promise<UploadTicketFields | { error: string }>;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** What the file window offers for a picture. */
export const IMAGE_TYPES = "image/png,image/webp,image/avif,image/jpeg";

/** Why a file can't be uploaded as a picture. */
export const photoProblem = (file: File) =>
  !file.type.startsWith("image/")
    ? "isn't an image"
    : file.size > MAX_UPLOAD_BYTES
      ? "is over 10 MB"
      : undefined;

/** Uploads one file with a ticket of its own. `onStatus` gets "Uploading… 40%". */
export async function uploadFile(
  file: File,
  getTicket: GetTicket,
  onStatus: (text: string) => void,
  label = "Uploading",
) {
  onStatus(`${label}… 0%`);
  const ticket = await answered(getTicket)();
  if ("error" in ticket) throw new Error(ticket.error);
  const res = await uploadToCloudinary(file, ticket, (p) =>
    onStatus(`${label}… ${p}%`),
  );
  return { url: res.secure_url, publicId: res.public_id, format: res.format };
}

/** The same for a picture: refuses other files and big ones first. */
export async function uploadImage(
  file: File,
  getTicket: GetTicket,
  onStatus: (text: string) => void,
  label?: string,
) {
  const problem = photoProblem(file);
  if (problem) throw new Error(`${file.name} ${problem}.`);
  return uploadFile(file, getTicket, onStatus, label);
}

/** Uploads one file with a signed ticket; reports progress 0–100. */
function uploadToCloudinary(
  file: File,
  ticket: UploadTicketFields,
  onProgress: (pct: number) => void,
) {
  return new Promise<{
    secure_url: string;
    public_id: string;
    format: string;
  }>((resolve, reject) => {
    const body = new FormData();
    for (const [k, v] of Object.entries(ticket.fields)) body.append(k, v);
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", ticket.url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && json.secure_url)
          resolve(json);
        else reject(new Error(json?.error?.message ?? "Upload failed"));
      } catch {
        reject(new Error("Upload failed"));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(body);
  });
}

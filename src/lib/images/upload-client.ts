// src/lib/images/upload-client.ts
// Browser side of Cloudinary uploads: sends one file straight to Cloudinary with a
// short-lived signed ticket from the server, reporting progress.

export type UploadTicketFields = {
  url: string;
  fields: Record<string, string>;
};

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Uploads one file with a signed ticket; reports progress 0–100. */
export function uploadToCloudinary(
  file: File,
  ticket: UploadTicketFields,
  onProgress: (pct: number) => void,
) {
  return new Promise<{ secure_url: string; public_id: string }>(
    (resolve, reject) => {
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
    },
  );
}

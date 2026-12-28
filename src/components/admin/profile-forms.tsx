// src/components/admin/profile-forms.tsx
// A staff member's profile: picture, general details and signature. Used on "Your account"
// and, for admins, on each staff member's page. Pictures save as soon as they're uploaded;
// the details save with the form.
"use client";

import {
  Check,
  Eraser,
  ImagePlus,
  Loader2,
  PenLine,
  Trash2,
  Upload,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  getStaffImageTicket,
  type ProfileFormState,
  saveStaffProfile,
  setStaffImage,
} from "@/lib/admin/profile-actions";
import { avatarUrl, signatureImageUrl } from "@/lib/images/cloudinary-url";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { Dialog } from "./dialog";
import { useFirstError } from "./form-layout";
import { btn, input, primary } from "./styles";

export type StaffProfile = {
  id: string;
  name: string;
  designation: string | null;
  department: string | null;
  phone: string | null;
  officePhone: string | null;
  workEmail: string | null;
  /** Sign-in email, used on documents when there's no work email. */
  email: string | null;
  avatarUrl: string | null;
  signatureUrl: string | null;
  signOnDocuments: boolean;
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Round picture, or initials when there's none. */
export function StaffAvatar({
  name,
  url,
  size = 36,
  className,
}: {
  name: string;
  url: string | null;
  size?: number;
  className?: string;
}) {
  return url ? (
    // biome-ignore lint/performance/noImgElement: small Cloudinary-sized avatar
    <img
      src={avatarUrl(url, size)}
      alt=""
      width={size}
      height={size}
      className={cn("shrink-0 rounded-full object-cover", className)}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(11, size / 3) }}
    >
      {initialsOf(name)}
    </span>
  );
}

/** Upload a file (or a drawn signature) and save it on the profile straight away. */
function useImageSaver(staffId: string, kind: "avatar" | "signature") {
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
        const ticket = await getStaffImageTicket(staffId, kind);
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        setStatus("Saving…");
        const saved = await setStaffImage(staffId, kind, res.secure_url);
        if (saved.error) throw new Error(saved.error);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
      }
      setStatus(null);
    });
  const remove = () =>
    start(async () => {
      setError(null);
      const res = await setStaffImage(staffId, kind, null);
      if (res.error) setError(res.error);
    });
  return { busy, status, error, save, remove };
}

function FilePicker({
  onFile,
  disabled,
  children,
}: {
  onFile: (f: File) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => ref.current?.click()}
        className={btn}
      >
        {children}
      </button>
    </>
  );
}

/* ---------------------------------------------------------- the picture */

export function AvatarEditor({ staff }: { staff: StaffProfile }) {
  const img = useImageSaver(staff.id, "avatar");
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative">
        <StaffAvatar name={staff.name} url={staff.avatarUrl} size={88} />
        {img.busy ? (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-background/70">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <FilePicker onFile={img.save} disabled={img.busy}>
            <ImagePlus className="size-4" aria-hidden="true" />
            {staff.avatarUrl ? "Change picture" : "Upload picture"}
          </FilePicker>
          {staff.avatarUrl ? (
            <button
              type="button"
              disabled={img.busy}
              onClick={img.remove}
              className={cn(btn, "text-muted-foreground")}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Remove
            </button>
          ) : null}
        </div>
        <p
          className={cn(
            "text-xs",
            img.error ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {img.error ??
            img.status ??
            "Seen by your colleagues only. JPG or PNG, up to 10 MB."}
        </p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- the details */

/** What came of a save, beside the button. */
export function SaveNote({
  state,
  pending,
  dirty,
  done = "Saved",
}: {
  state: { ok?: boolean; error?: string; fieldErrors?: object };
  pending: boolean;
  dirty: boolean;
  done?: string;
}) {
  if (pending) return null;
  if (state.error || state.fieldErrors)
    return (
      <p role="alert" className="text-sm text-destructive">
        {state.error ?? "Please fix the highlighted fields."}
      </p>
    );
  if (dirty)
    return <p className="text-sm text-muted-foreground">Not saved yet</p>;
  return state.ok ? (
    <output className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
      <Check className="size-4" aria-hidden="true" />
      {done}
    </output>
  ) : null;
}

export function ProfileDetailsForm({ staff }: { staff: StaffProfile }) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(
    saveStaffProfile,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const form = useFirstError(state);
  const [dirty, setDirty] = useState(false);
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.ok) setDirty(false);
  }
  useLeaveWarning(dirty && !pending);
  const text = (
    name:
      | "name"
      | "designation"
      | "department"
      | "phone"
      | "officePhone"
      | "workEmail",
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string } = {},
  ) => {
    const { hint, ...rest } = props;
    return (
      <Field id={id(name)} label={label} error={errors[name]} hint={hint}>
        <input
          id={id(name)}
          name={name}
          defaultValue={staff[name] ?? ""}
          aria-invalid={Boolean(errors[name])}
          className={input}
          {...rest}
        />
      </Field>
    );
  };
  return (
    <form
      ref={form}
      onChange={() => setDirty(true)}
      // Not `action`: that would empty the boxes when something has to be fixed
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      noValidate
      className="space-y-4"
    >
      <input type="hidden" name="id" value={staff.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          {text("name", "Full name", {
            maxLength: 100,
            autoComplete: "name",
            hint: "As it prints under the signature, e.g. Md. Rahim Uddin.",
          })}
        </div>
        {text("designation", "Designation", {
          maxLength: 80,
          placeholder: "e.g. Sales Manager",
        })}
        {text("phone", "Mobile", {
          type: "tel",
          maxLength: 30,
          placeholder: "01712-345678",
        })}
        <div className="sm:col-span-2">
          {text("workEmail", "Email on documents", {
            type: "email",
            maxLength: 200,
            placeholder: staff.email ?? "sales@…",
            hint: staff.email
              ? "Leave empty to use the sign-in email."
              : undefined,
          })}
        </div>
        {text("department", "Department (optional)", {
          maxLength: 80,
          placeholder: "e.g. Sales & Service",
        })}
        {text("officePhone", "Office phone (optional)", {
          type: "tel",
          maxLength: 30,
        })}
      </div>
      <label className="flex items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          name="signOnDocuments"
          defaultChecked={staff.signOnDocuments}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          Print the signature on quotations, invoices and money receipts
          {staff.signatureUrl ? "" : ", once there is one"}
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3 border-t pt-4">
        <button type="submit" disabled={pending || !dirty} className={primary}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {pending ? "Saving…" : "Save profile"}
        </button>
        <SaveNote state={state} pending={pending} dirty={dirty} />
      </div>
    </form>
  );
}

/* ---------------------------------------------------------- the signature */

export function SignatureEditor({ staff }: { staff: StaffProfile }) {
  const img = useImageSaver(staff.id, "signature");
  const [drawing, setDrawing] = useState(false);
  const contact = [staff.phone, staff.workEmail || staff.email]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="space-y-4">
      {/* How it prints */}
      <div className="rounded-xl border bg-white p-4 text-sm text-zinc-900">
        <p className="font-semibold">With Best Regards,</p>
        <div className="my-2 flex h-16 items-end">
          {staff.signatureUrl ? (
            // biome-ignore lint/performance/noImgElement: Cloudinary-trimmed signature preview
            <img
              src={signatureImageUrl(staff.signatureUrl)}
              alt={`${staff.name}'s signature`}
              className={cn(
                "max-h-16 max-w-56 object-contain",
                !staff.signOnDocuments && "opacity-30",
              )}
            />
          ) : (
            <span className="text-xs text-zinc-400 italic">
              No signature yet
            </span>
          )}
        </div>
        <p className="font-semibold">{staff.name}</p>
        {staff.designation ? (
          <p className="font-semibold">{staff.designation}</p>
        ) : null}
        {contact ? <p className="text-zinc-600">{contact}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={img.busy}
          onClick={() => setDrawing(true)}
          className={btn}
        >
          <PenLine className="size-4" aria-hidden="true" />
          Draw signature
        </button>
        <FilePicker onFile={img.save} disabled={img.busy}>
          {img.busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="size-4" aria-hidden="true" />
          )}
          Upload image
        </FilePicker>
        {staff.signatureUrl ? (
          <button
            type="button"
            disabled={img.busy}
            onClick={img.remove}
            className={cn(btn, "text-muted-foreground")}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Remove
          </button>
        ) : null}
      </div>
      <p
        className={cn(
          "text-xs",
          img.error ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {img.error ??
          img.status ??
          "Draw it with the mouse or a finger, or upload a photo of it in dark ink on white paper."}
      </p>
      {drawing ? (
        <SignaturePad
          onClose={() => setDrawing(false)}
          onDone={(file) => {
            setDrawing(false);
            img.save(file);
          }}
        />
      ) : null}
    </div>
  );
}

/** Draw with mouse, pen or finger; saved as a transparent PNG. */
function SignaturePad({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (file: File) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    // Sharp lines on high-density screens
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = c.getBoundingClientRect();
    c.width = width * ratio;
    c.height = height * ratio;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0b1f4d";
    ctx.lineWidth = 2.4;
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const ctx = () => canvasRef.current?.getContext("2d") ?? null;

  const clear = () => {
    const c = canvasRef.current;
    const g = ctx();
    if (c && g) {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.restore();
    }
    setEmpty(true);
  };

  return (
    <Dialog
      title="Draw your signature"
      description="Sign inside the box with the mouse, a pen or your finger."
      onClose={onClose}
      className="max-w-2xl"
    >
      <div className="space-y-4">
        <canvas
          ref={canvasRef}
          aria-label="Signature pad"
          className="h-48 w-full touch-none rounded-xl border-2 border-dashed bg-white"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawingRef.current = true;
            const p = point(e);
            last.current = p;
            const g = ctx();
            if (g) {
              g.beginPath();
              g.arc(p.x, p.y, 1.1, 0, Math.PI * 2);
              g.fillStyle = "#0b1f4d";
              g.fill();
            }
            setEmpty(false);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current || !last.current) return;
            const p = point(e);
            const g = ctx();
            if (g) {
              g.beginPath();
              g.moveTo(last.current.x, last.current.y);
              g.lineTo(p.x, p.y);
              g.stroke();
            }
            last.current = p;
          }}
          onPointerUp={() => {
            drawingRef.current = false;
            last.current = null;
          }}
          onPointerCancel={() => {
            drawingRef.current = false;
            last.current = null;
          }}
        />
        <div className="flex flex-wrap justify-between gap-3 border-t pt-4">
          <button type="button" onClick={clear} className={btn}>
            <Eraser className="size-4" aria-hidden="true" />
            Clear
          </button>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className={btn}>
              Cancel
            </button>
            <button
              type="button"
              disabled={empty}
              onClick={() =>
                canvasRef.current?.toBlob((blob) => {
                  if (blob)
                    onDone(
                      new File([blob], "signature.png", { type: "image/png" }),
                    );
                }, "image/png")
              }
              className={primary}
            >
              <Check className="size-4" aria-hidden="true" />
              Use this signature
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

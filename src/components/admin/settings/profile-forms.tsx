// src/components/admin/settings/profile-forms.tsx
// A staff member's profile: picture, general details and signature. Used on "Your account"
// and, for admins, on each staff member's page. Pictures save as soon as they're uploaded;
// the details save with the form.
"use client";

import {
  Check,
  Eraser,
  ImagePlus,
  Loader2,
  type LucideIcon,
  PenLine,
  Trash2,
  Upload,
} from "lucide-react";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { Dialog } from "@/components/admin/shared/dialog";
import { Field } from "@/components/admin/shared/forms/fields";
import {
  ImageButton,
  UploadNote,
  useImageUpload,
} from "@/components/admin/shared/forms/image-upload";
import {
  useFirstError,
  useLeaveWarning,
} from "@/components/admin/shared/forms/record-form";
import { btn, input, primary } from "@/components/admin/shared/styles";
import {
  getStaffImageTicket,
  type ProfileFormState,
  saveStaffProfile,
  setStaffImage,
} from "@/lib/admin/settings/profile-actions";
import { TO_FIX } from "@/lib/forms/to-fix";
import { avatarUrl, signatureImageUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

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

/** Uploads a picture (or a drawn signature) and saves it on the profile straight away. */
function useImageSaver(staffId: string, kind: "avatar" | "signature") {
  const image = useImageUpload(
    () => getStaffImageTicket(staffId, kind),
    (url) => setStaffImage(staffId, kind, url),
  );
  return {
    ...image,
    remove: () => image.run(() => setStaffImage(staffId, kind, null)),
  };
}

/** Upload (or change) and Remove, with what came of it. */
function ImageTools({
  image,
  has,
  icon,
  label,
  hint,
  children,
}: {
  image: ReturnType<typeof useImageSaver>;
  /** There is one now. */
  has: boolean;
  icon: LucideIcon;
  label: string;
  hint: string;
  /** Before the upload button. */
  children?: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {children}
        <ImageButton onFile={image.upload} busy={image.busy} icon={icon}>
          {label}
        </ImageButton>
        {has ? (
          <button
            type="button"
            disabled={image.busy}
            onClick={image.remove}
            className={cn(btn, "text-muted-foreground")}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Remove
          </button>
        ) : null}
      </div>
      <UploadNote error={image.error} status={image.status}>
        {hint}
      </UploadNote>
    </div>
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
      <ImageTools
        image={img}
        has={Boolean(staff.avatarUrl)}
        icon={ImagePlus}
        label={staff.avatarUrl ? "Change picture" : "Upload picture"}
        hint="Seen by your colleagues only. JPG or PNG, up to 10 MB."
      />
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
        {state.error ?? TO_FIX}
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
          <BusyIcon busy={pending} />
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
      <ImageTools
        image={img}
        has={Boolean(staff.signatureUrl)}
        icon={Upload}
        label="Upload image"
        hint="Draw it with the mouse or a finger, or upload a photo of it in dark ink on white paper."
      >
        <button
          type="button"
          disabled={img.busy}
          onClick={() => setDrawing(true)}
          className={btn}
        >
          <PenLine className="size-4" aria-hidden="true" />
          Draw signature
        </button>
      </ImageTools>
      {drawing ? (
        <SignaturePad
          onClose={() => setDrawing(false)}
          onDone={(file) => {
            setDrawing(false);
            img.upload(file);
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

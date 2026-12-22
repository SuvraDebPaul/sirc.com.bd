// src/components/admin/staff-forms.tsx
// Client forms for staff accounts (admins) and for your own password (everyone).
"use client";

import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import Link from "next/link";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useState,
  useTransition,
} from "react";
import {
  changeOwnPassword,
  createStaff,
  deleteStaff,
  resetStaffPassword,
  type StaffFormState,
  setStaffActive,
  signOutOtherDevices,
  signOutStaffEverywhere,
  updateStaff,
} from "@/lib/admin/staff-actions";
import { USERNAME_HINT } from "@/lib/auth/identity";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { btn, input, primary } from "./styles";

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Submit without React resetting the fields when the server returns errors. */
function submitKeepingValues(action: (data: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
}

/* ------------------------------------------------------ temporary password */

export function TempPasswordNotice({
  password,
  name,
  signIn,
  children,
}: {
  password: string;
  name: string;
  /** Their username, or their email if they have no username. */
  signIn: string;
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3 rounded-xl border border-amber-600/30 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="font-medium">
        Temporary password for {name}. It is shown only once.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="rounded-lg border border-amber-600/30 bg-background px-3 py-2 font-mono text-base tracking-wide select-all">
          {password}
        </code>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(password);
            setCopied(true);
          }}
          className={btn}
        >
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p>
        Give it to them privately (in person, or a direct message), with their
        sign-in name <span className="font-medium">{signIn}</span>. When they
        sign in at <span className="font-medium">/login</span>, they'll be asked
        to choose their own password straight away.
      </p>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------- details form */

type Details = {
  id: string;
  name: string;
  username: string | null;
  email: string | null;
  designation: string | null;
  phone: string | null;
  role: "ADMIN" | "STAFF";
};

export function StaffDetailsForm({
  staff,
  self,
}: {
  /** Omit to add a new account. */
  staff?: Details;
  /** Editing your own account: the role is locked. */
  self?: boolean;
}) {
  const [state, action, pending] = useActionState<StaffFormState, FormData>(
    staff ? updateStaff : createStaff,
    {},
  );
  const [values, setValues] = useState({
    name: staff?.name ?? "",
    username: staff?.username ?? "",
    email: staff?.email ?? "",
    designation: staff?.designation ?? "",
    phone: staff?.phone ?? "",
    role: staff?.role ?? "STAFF",
  });
  const uid = useId();
  const errors = state.fieldErrors ?? {};

  // Created: show the one-time password instead of the form
  if (!staff && state.ok && state.tempPassword && state.id) {
    return (
      <TempPasswordNotice
        password={state.tempPassword}
        name={values.name}
        signIn={values.username.trim().toLowerCase() || values.email.trim()}
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={`/admin/staff/${state.id}`} className={btn}>
            Open their account
          </Link>
          <Link href="/admin/staff" className={btn}>
            Back to staff
          </Link>
        </div>
      </TempPasswordNotice>
    );
  }

  return (
    <form
      noValidate
      onSubmit={submitKeepingValues(action)}
      className="space-y-4"
    >
      {staff ? <input type="hidden" name="id" value={staff.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {staff ? null : (
          <div className="sm:col-span-2">
            <Field id={`${uid}-name`} label="Name" error={errors.name}>
              <input
                id={`${uid}-name`}
                name="name"
                value={values.name}
                onChange={(e) =>
                  setValues((v) => ({ ...v, name: e.target.value }))
                }
                maxLength={100}
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
                className={input}
              />
            </Field>
          </div>
        )}
        <Field
          id={`${uid}-username`}
          label="Username"
          error={errors.username}
          hint={USERNAME_HINT}
        >
          <input
            id={`${uid}-username`}
            name="username"
            value={values.username}
            onChange={(e) =>
              setValues((v) => ({ ...v, username: e.target.value }))
            }
            maxLength={30}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={Boolean(errors.username)}
            className={input}
          />
        </Field>
        <Field
          id={`${uid}-email`}
          label="Email"
          error={errors.email}
          hint="Optional if they have a username. They can sign in with either."
        >
          <input
            id={`${uid}-email`}
            name="email"
            type="email"
            value={values.email}
            onChange={(e) =>
              setValues((v) => ({ ...v, email: e.target.value }))
            }
            maxLength={200}
            autoComplete="off"
            aria-invalid={Boolean(errors.email)}
            className={input}
          />
        </Field>
        {/* Editing: these live in the Profile panel */}
        {staff ? null : (
          <>
            <Field
              id={`${uid}-designation`}
              label="Designation"
              error={errors.designation}
              hint="Under their name when they sign a quotation."
            >
              <input
                id={`${uid}-designation`}
                name="designation"
                value={values.designation}
                onChange={(e) =>
                  setValues((v) => ({ ...v, designation: e.target.value }))
                }
                maxLength={80}
                placeholder="e.g. Manager – Sales & Service"
                autoComplete="off"
                aria-invalid={Boolean(errors.designation)}
                className={input}
              />
            </Field>
            <Field
              id={`${uid}-phone`}
              label="Contact number"
              error={errors.phone}
              hint="Printed with their signature. Empty uses the company number."
            >
              <input
                id={`${uid}-phone`}
                name="phone"
                type="tel"
                value={values.phone}
                onChange={(e) =>
                  setValues((v) => ({ ...v, phone: e.target.value }))
                }
                maxLength={30}
                placeholder="+88 01335 487308"
                autoComplete="off"
                aria-invalid={Boolean(errors.phone)}
                className={input}
              />
            </Field>
          </>
        )}
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium">Role</legend>
        {self && staff ? (
          <input type="hidden" name="role" value={staff.role} />
        ) : null}
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              [
                "STAFF",
                "Staff",
                "Orders, leads, products and the home slider. Can't delete anything except photos.",
              ],
              [
                "ADMIN",
                "Admin",
                "Everything staff can do, plus deleting, staff accounts and revenue figures.",
              ],
            ] as const
          ).map(([value, label, text]) => (
            <label
              key={value}
              className={cn(
                "flex gap-3 rounded-lg border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5",
                self ? "cursor-not-allowed opacity-70" : "cursor-pointer",
              )}
            >
              <input
                type="radio"
                name={self ? undefined : "role"}
                value={value}
                checked={values.role === value}
                disabled={self}
                onChange={() => setValues((v) => ({ ...v, role: value }))}
                className="mt-0.5 accent-primary"
              />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="text-muted-foreground">{text}</span>
              </span>
            </label>
          ))}
        </div>
        {self ? (
          <p className="text-xs text-muted-foreground">
            You can't change your own role. Ask another admin.
          </p>
        ) : null}
        {errors.role ? (
          <p className="text-sm text-destructive">{errors.role}</p>
        ) : null}
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <p
          role={state.error && !pending ? "alert" : "status"}
          className={cn(
            "mr-auto text-sm",
            state.error && !pending
              ? "text-destructive"
              : "text-muted-foreground",
          )}
        >
          {pending ? "Saving…" : (state.error ?? (state.ok ? "Saved" : ""))}
        </p>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="size-4" aria-hidden="true" />
          )}
          {staff ? "Save changes" : "Create account"}
        </button>
      </div>
    </form>
  );
}

/* ----------------------------------------------------- admin: account tools */

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (
    fn: () => Promise<{ error?: string } | undefined>,
    after?: (res: { error?: string; tempPassword?: string }) => void,
  ) =>
    start(async () => {
      setError(null);
      const res = (await fn()) ?? {};
      if (res.error) setError(res.error);
      else after?.(res);
    });
  return { pending, error, run };
}

export function StaffSecurityTools({
  id,
  name,
  signIn,
  sessions,
}: {
  id: string;
  name: string;
  signIn: string;
  sessions: number;
}) {
  const { pending, error, run } = useAction();
  const [temp, setTemp] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  return (
    <div className="space-y-3">
      {temp ? (
        <TempPasswordNotice password={temp} name={name} signIn={signIn} />
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            if (
              await confirm({
                title: "Reset password",
                message: (
                  <>
                    Reset <strong>{name}</strong>'s password?
                  </>
                ),
                details: [
                  "Their current password stops working.",
                  "They're signed out on every device.",
                  "You'll get a temporary password to give them. They choose their own at the next sign-in.",
                ],
                confirmLabel: "Reset password",
              })
            ) {
              run(
                () => resetStaffPassword(id),
                (res) => setTemp(res.tempPassword ?? null),
              );
            }
          }}
          className={btn}
        >
          <KeyRound className="size-4" aria-hidden="true" />
          Reset password
        </button>
        <button
          type="button"
          disabled={pending || sessions === 0}
          onClick={async () => {
            if (
              await confirm({
                title: "Sign out everywhere",
                message: (
                  <>
                    Sign <strong>{name}</strong> out of{" "}
                    {sessions === 1
                      ? "their device"
                      : `all ${sessions} devices`}
                    ?
                  </>
                ),
                details: [
                  "Their password stays the same; they can sign in again.",
                ],
                confirmLabel: "Sign out everywhere",
              })
            ) {
              run(() => signOutStaffEverywhere(id));
            }
          }}
          className={btn}
        >
          <LogOut className="size-4" aria-hidden="true" />
          Sign out everywhere
        </button>
        {pending ? (
          <Loader2
            className="size-4 animate-spin self-center text-muted-foreground"
            aria-label="Working"
          />
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {confirmDialog}
    </div>
  );
}

export function StaffAccessTools({
  id,
  name,
  active,
  canDelete,
}: {
  id: string;
  name: string;
  active: boolean;
  /** Only accounts with no recorded work can be deleted. */
  canDelete: boolean;
}) {
  const { pending, error, run } = useAction();
  const [confirm, confirmDialog] = useConfirm();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {active ? (
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              if (
                await confirm({
                  title: "Deactivate account",
                  message: (
                    <>
                      Deactivate <strong>{name}</strong>'s account?
                    </>
                  ),
                  details: [
                    "They're signed out at once and can't sign in until reactivated.",
                    "Their name stays on everything they did.",
                  ],
                  tip: "You can reactivate the account later; their old password works again.",
                  confirmLabel: "Deactivate account",
                  tone: "danger",
                })
              ) {
                run(() => setStaffActive(id, false));
              }
            }}
            className={cn(
              btn,
              "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
            )}
          >
            <UserX className="size-4" aria-hidden="true" />
            Deactivate account
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setStaffActive(id, true))}
            className={btn}
          >
            <UserCheck className="size-4" aria-hidden="true" />
            Reactivate account
          </button>
        )}
        {canDelete ? (
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              if (
                await confirm({
                  title: "Delete account",
                  message: (
                    <>
                      This permanently deletes <strong>{name}</strong>'s
                      account.
                    </>
                  ),
                  tip: "To only stop them signing in, deactivate the account instead.",
                  irreversible: true,
                  confirmLabel: "Delete account",
                  tone: "danger",
                })
              ) {
                run(() => deleteStaff(id));
              }
            }}
            className={cn(
              btn,
              "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
            )}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete account
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {confirmDialog}
    </div>
  );
}

/* ------------------------------------------------------------- own account */

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const [state, action, pending] = useActionState<StaffFormState, FormData>(
    changeOwnPassword,
    {},
  );
  const uid = useId();
  const errors = state.fieldErrors ?? {};
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";

  return (
    <form
      noValidate
      onSubmit={submitKeepingValues(action)}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field
            id={`${uid}-current`}
            label={forced ? "Temporary password" : "Current password"}
            error={errors.current}
          >
            <input
              id={`${uid}-current`}
              name="current"
              type={type}
              autoComplete="current-password"
              aria-invalid={Boolean(errors.current)}
              className={input}
            />
          </Field>
        </div>
        <Field
          id={`${uid}-next`}
          label="New password"
          error={errors.next}
          hint="At least 10 characters. A short sentence is easy to remember and hard to guess."
        >
          <input
            id={`${uid}-next`}
            name="next"
            type={type}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.next)}
            className={input}
          />
        </Field>
        <Field
          id={`${uid}-confirm`}
          label="New password again"
          error={errors.confirm}
        >
          <input
            id={`${uid}-confirm`}
            name="confirm"
            type={type}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.confirm)}
            className={input}
          />
        </Field>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
        <input
          type="checkbox"
          checked={show}
          onChange={(e) => setShow(e.target.checked)}
          className="size-4 accent-primary"
        />
        Show passwords
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <KeyRound className="size-4" aria-hidden="true" />
          )}
          {forced ? "Set password and continue" : "Change password"}
        </button>
        <p
          role={state.error && !pending ? "alert" : "status"}
          className={cn(
            "text-sm",
            state.error && !pending
              ? "text-destructive"
              : "text-muted-foreground",
          )}
        >
          {pending
            ? "Saving…"
            : (state.error ??
              (state.ok
                ? "Password changed. Your other devices were signed out."
                : ""))}
        </p>
      </div>
    </form>
  );
}

export function SignOutOtherDevicesButton({ count }: { count: number }) {
  const { pending, error, run } = useAction();
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {count
          ? `You're also signed in on ${count} other device${count === 1 ? "" : "s"}.`
          : "You're not signed in anywhere else."}
      </p>
      {count ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => signOutOtherDevices())}
          className={btn}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="size-4" aria-hidden="true" />
          )}
          Sign out other devices
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

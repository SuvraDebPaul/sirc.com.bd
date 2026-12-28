// src/components/admin/staff-forms.tsx
// Client forms for staff accounts (admins) and for your own password and devices (everyone).
"use client";

import { Check, Copy, Loader2 } from "lucide-react";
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
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { ActionMenu } from "./action-menu";
import { useConfirm } from "./confirm-dialog";
import { Field, useLeaveWarning } from "./content-form-parts";
import { Dialog } from "./dialog";
import { FormLayout, useFirstError } from "./form-layout";
import { SaveNote } from "./profile-forms";
import { FormSection } from "./purchase-parts";
import { heroButton, heroPrimary } from "./record-hero";
import { type Role, roles } from "./staff-roles";
import { btn, card, input, primary } from "./styles";

/** Submit without React resetting the fields when the server returns errors. */
function submitKeepingValues(action: (data: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
}

/* ------------------------------------------------------ temporary password */

/** What a new or locked-out colleague needs to sign in, ready to copy. */
function SignInDetails({
  password,
  signIn,
}: {
  password: string;
  /** Their username, or their email if they have no username. */
  signIn: string;
}) {
  const [copied, setCopied] = useState(false);
  const page = `${window.location.origin}/login`;
  return (
    <div className="space-y-4 text-sm">
      <dl className="divide-y divide-border/60 rounded-xl bg-muted/50 px-4">
        {[
          ["Sign in at", page],
          ["Username or email", signIn],
          ["Temporary password", password],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-3"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-semibold break-all select-all">{value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              `Sign in at ${page}\nUsername: ${signIn}\nTemporary password: ${password}`,
            );
            setCopied(true);
          } catch {
            // Not allowed to copy: the text above can be selected
          }
        }}
        className={cn(btn, "h-10")}
      >
        {copied ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Copy className="size-4" aria-hidden="true" />
        )}
        {copied ? "Copied" : "Copy all three"}
      </button>
      <p className="text-muted-foreground">
        Give it to them in person or in a direct message. They choose their own
        password when they sign in.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------- role */

function RolePicker({
  value,
  onChange,
  locked,
  error,
}: {
  value: Role;
  onChange: (r: Role) => void;
  /** Your own role: another admin has to change it. */
  locked?: boolean;
  error?: string;
}) {
  return (
    <fieldset data-invalid={error ? true : undefined}>
      <legend className="sr-only">Role</legend>
      {/* A disabled choice isn't sent */}
      {locked ? <input type="hidden" name="role" value={value} /> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {roles.map((r) => (
          <label
            key={r.value}
            className={cn(
              "flex gap-3 rounded-xl border p-3.5 text-sm transition-colors has-checked:border-primary/50 has-checked:bg-primary/[0.04] has-focus-visible:ring-4 has-focus-visible:ring-primary/15",
              locked
                ? "cursor-not-allowed opacity-70"
                : "cursor-pointer hover:border-foreground/25",
            )}
          >
            <input
              type="radio"
              name={locked ? undefined : "role"}
              value={r.value}
              checked={value === r.value}
              disabled={locked}
              onChange={() => onChange(r.value)}
              className="mt-0.5 size-4 shrink-0 accent-primary"
            />
            <span>
              <span className="block font-semibold">{r.label}</span>
              <span className="text-[13px] text-muted-foreground">
                {r.text}
              </span>
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <p className="mt-2 text-sm text-destructive">{error}</p>
      ) : locked ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Another admin has to change your role.
        </p>
      ) : null}
    </fieldset>
  );
}

/* -------------------------------------------------------------- new account */

/** "Md. Rahim Uddin" → "rahim.uddin": a start for the username. */
function usernameFrom(name: string) {
  const words = name
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .filter((w) => w && !["md", "mr", "mrs", "ms", "engr"].includes(w));
  const made = words.slice(0, 2).join(".").slice(0, 30);
  return made.length >= 3 ? made : "";
}

export function NewStaffForm() {
  const uid = useId();
  const [state, action, pending] = useActionState<StaffFormState, FormData>(
    createStaff,
    {},
  );
  const form = useFirstError(state);
  const errors = state.fieldErrors ?? {};
  const [v, setV] = useState({
    name: "",
    designation: "",
    phone: "",
    email: "",
    role: "STAFF" as Role,
  });
  // Follows the name until it's typed in
  const [typed, setTyped] = useState<string | null>(null);
  const username = typed ?? usernameFrom(v.name);
  const dirty = Boolean(v.name || v.email || v.phone || typed);
  useLeaveWarning(dirty && !pending && !state.ok);

  if (state.ok && state.tempPassword && state.id)
    return (
      <div className={cn(card, "mx-auto max-w-xl p-6")}>
        <h2 className="font-heading text-lg font-semibold">
          {v.name.trim()} can sign in now
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          Copy this before you leave: the password is shown only once.
        </p>
        <SignInDetails
          password={state.tempPassword}
          signIn={username.trim().toLowerCase() || v.email.trim()}
        />
        <div className="mt-5 flex flex-wrap gap-2 border-t pt-5">
          <Link href={`/admin/staff/${state.id}`} className={primary}>
            Open the account
          </Link>
          <Link href="/admin/staff" className={cn(btn, "h-10")}>
            Back to staff
          </Link>
        </div>
      </div>
    );

  const box = (
    name: "name" | "designation" | "phone" | "email",
    label: string,
    rest: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string } = {},
  ) => {
    const { hint, ...props } = rest;
    return (
      <Field
        id={`${uid}-${name}`}
        label={label}
        error={errors[name]}
        hint={hint}
      >
        <input
          id={`${uid}-${name}`}
          name={name}
          value={v[name]}
          onChange={(e) => setV({ ...v, [name]: e.target.value })}
          autoComplete="off"
          aria-invalid={Boolean(errors[name])}
          className={input}
          {...props}
        />
      </Field>
    );
  };

  return (
    <form ref={form} noValidate onSubmit={submitKeepingValues(action)}>
      <FormLayout
        label="New account"
        figure={v.name.trim() || "No name yet"}
        rows={[
          {
            label: "Role",
            value: roles.find((r) => r.value === v.role)?.label,
          },
          { label: "Signs in as", value: username || v.email || "Not chosen" },
        ]}
        extra={
          <p>
            Next you get a temporary password to give them. They choose their
            own when they first sign in.
          </p>
        }
        save={{ label: "Create account" }}
        state={{
          error:
            state.error ??
            (state.fieldErrors
              ? "Please fix the highlighted fields."
              : undefined),
        }}
        pending={pending}
        dirty={dirty}
      >
        <FormSection
          title="Who are they?"
          description="Printed under the documents they sign."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              {box("name", "Full name", {
                maxLength: 100,
                placeholder: "e.g. Md. Rahim Uddin",
              })}
            </div>
            {box("designation", "Designation (optional)", {
              maxLength: 80,
              placeholder: "e.g. Sales Manager",
            })}
            {box("phone", "Mobile (optional)", {
              type: "tel",
              maxLength: 30,
              placeholder: "01712-345678",
            })}
          </div>
        </FormSection>
        <FormSection
          title="How do they sign in?"
          description="With the username or the email. One of the two is enough."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={`${uid}-username`}
              label="Username"
              error={errors.username}
              hint={USERNAME_HINT}
            >
              <input
                id={`${uid}-username`}
                name="username"
                value={username}
                onChange={(e) => setTyped(e.target.value)}
                maxLength={30}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(errors.username)}
                className={input}
              />
            </Field>
            {box("email", "Email", { type: "email", maxLength: 200 })}
          </div>
        </FormSection>
        <FormSection title="What can they do?">
          <RolePicker
            value={v.role}
            onChange={(role) => setV({ ...v, role })}
            error={errors.role}
          />
        </FormSection>
      </FormLayout>
    </form>
  );
}

/* --------------------------------------------------- admin: sign-in and role */

export function StaffSignInForm({
  staff,
  self,
}: {
  staff: {
    id: string;
    username: string | null;
    email: string | null;
    role: Role;
  };
  /** Your own account: the role is locked. */
  self: boolean;
}) {
  const uid = useId();
  const [state, action, pending] = useActionState<StaffFormState, FormData>(
    updateStaff,
    {},
  );
  const form = useFirstError(state);
  const errors = state.fieldErrors ?? {};
  const [dirty, setDirty] = useState(false);
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.ok) setDirty(false);
  }
  useLeaveWarning(dirty && !pending);
  const [role, setRole] = useState<Role>(staff.role);

  return (
    <form
      ref={form}
      noValidate
      onChange={() => setDirty(true)}
      onSubmit={submitKeepingValues(action)}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={staff.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id={`${uid}-username`}
          label="Username"
          error={errors.username}
          hint={USERNAME_HINT}
        >
          <input
            id={`${uid}-username`}
            name="username"
            defaultValue={staff.username ?? ""}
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
          label="Sign-in email"
          error={errors.email}
          hint="One of the two is enough."
        >
          <input
            id={`${uid}-email`}
            name="email"
            type="email"
            defaultValue={staff.email ?? ""}
            maxLength={200}
            autoComplete="off"
            aria-invalid={Boolean(errors.email)}
            className={input}
          />
        </Field>
      </div>
      <RolePicker
        value={role}
        onChange={setRole}
        locked={self}
        error={errors.role}
      />
      <div className="flex flex-wrap items-center gap-3 border-t pt-4">
        <button type="submit" disabled={pending || !dirty} className={primary}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {pending ? "Saving…" : "Save sign-in and role"}
        </button>
        <SaveNote state={state} pending={pending} dirty={dirty} />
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

/** The buttons on the dark header of someone else's account. */
export function StaffTools({
  id,
  name,
  signIn,
  sessions,
  active,
  canDelete,
}: {
  id: string;
  name: string;
  signIn: string;
  sessions: number;
  active: boolean;
  /** Only accounts with no recorded work can be deleted. */
  canDelete: boolean;
}) {
  const { pending, error, run } = useAction();
  const [confirm, confirmDialog] = useConfirm();
  const [temp, setTemp] = useState<string | null>(null);
  const [showTemp, setShowTemp] = useState(false);
  const who = <strong>{name}</strong>;

  const reset = async () => {
    if (
      await confirm({
        title: "Reset password",
        message: <>Give {who} a new temporary password?</>,
        details: [
          "Their current password stops working.",
          "They're signed out on every device.",
        ],
        confirmLabel: "Reset password",
      })
    )
      run(
        () => resetStaffPassword(id),
        (res) => {
          setTemp(res.tempPassword ?? null);
          setShowTemp(true);
        },
      );
  };
  const signOut = async () => {
    if (
      await confirm({
        title: "Sign out everywhere",
        message: (
          <>
            Sign {who} out of {plural(sessions, "device")}?
          </>
        ),
        details: ["Their password stays the same; they can sign in again."],
        confirmLabel: "Sign out everywhere",
      })
    )
      run(() => signOutStaffEverywhere(id));
  };
  const switchOff = async () => {
    if (
      await confirm({
        title: "Switch off account",
        message: <>Stop {who} from signing in?</>,
        details: [
          "They're signed out at once.",
          "Their name stays on everything they did.",
        ],
        tip: "You can switch it on again later; their old password works again.",
        confirmLabel: "Switch off account",
        tone: "danger",
      })
    )
      run(() => setStaffActive(id, false));
  };
  const remove = async () => {
    if (
      await confirm({
        title: "Delete account",
        message: <>This permanently deletes {who}&apos;s account.</>,
        tip: "To only stop them signing in, switch the account off instead.",
        irreversible: true,
        confirmLabel: "Delete account",
        tone: "danger",
      })
    )
      run(() => deleteStaff(id));
  };

  return (
    <>
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-label="Working" />
      ) : null}
      {temp ? (
        <button
          type="button"
          onClick={() => setShowTemp(true)}
          className={heroButton}
        >
          Show temporary password
        </button>
      ) : null}
      <ActionMenu
        label="More"
        plus={false}
        className={heroButton}
        items={[
          {
            label: "Sign out everywhere",
            onSelect: signOut,
            disabled: pending || !sessions,
          },
          active
            ? {
                label: "Switch off account",
                onSelect: switchOff,
                disabled: pending,
                danger: true,
              }
            : {
                label: "Switch on account",
                onSelect: () => run(() => setStaffActive(id, true)),
                disabled: pending,
              },
          ...(canDelete
            ? [
                {
                  label: "Delete account",
                  onSelect: remove,
                  disabled: pending,
                  danger: true,
                },
              ]
            : []),
        ]}
      />
      <button
        type="button"
        disabled={pending}
        onClick={reset}
        className={heroPrimary}
      >
        Reset password
      </button>
      {error ? (
        <p
          role="alert"
          className="basis-full rounded-lg bg-red-50 px-3 py-2 text-[13px] font-medium text-red-800"
        >
          {error}
        </p>
      ) : null}
      {confirmDialog}
      {temp && showTemp ? (
        <Dialog
          title={`New password for ${name}`}
          description="You can open this again until you leave the page."
          onClose={() => setShowTemp(false)}
        >
          <SignInDetails password={temp} signIn={signIn} />
        </Dialog>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------- own account */

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const uid = useId();
  const [state, action, pending] = useActionState<StaffFormState, FormData>(
    changeOwnPassword,
    {},
  );
  const form = useFirstError(state);
  const errors = state.fieldErrors ?? {};
  const [show, setShow] = useState(false);
  const [last, setLast] = useState(state);
  // Empty boxes again after a change
  const [version, setVersion] = useState(0);
  if (state !== last) {
    setLast(state);
    if (state.ok) setVersion(version + 1);
  }
  const box = (
    name: "current" | "next" | "confirm",
    label: string,
    autoComplete: string,
    hint?: ReactNode,
  ) => (
    <Field id={`${uid}-${name}`} label={label} error={errors[name]} hint={hint}>
      <input
        id={`${uid}-${name}`}
        name={name}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        aria-invalid={Boolean(errors[name])}
        className={input}
      />
    </Field>
  );

  return (
    <form
      key={version}
      ref={form}
      noValidate
      onSubmit={submitKeepingValues(action)}
      className="space-y-4"
    >
      {box(
        "current",
        forced ? "Temporary password" : "Current password",
        "current-password",
      )}
      {box(
        "next",
        "New password",
        "new-password",
        "At least 10 characters. A short sentence is easy to remember.",
      )}
      {box("confirm", "New password again", "new-password")}
      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-muted-foreground">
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
          ) : null}
          {forced ? "Set password and continue" : "Change password"}
        </button>
        <SaveNote
          state={state}
          pending={pending}
          // Nothing to keep here, so no "Not saved yet"
          dirty={false}
          done="Changed. Your other devices are signed out."
        />
      </div>
    </form>
  );
}

export function SignOutOtherDevices() {
  const { pending, error, run } = useAction();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => signOutOtherDevices())}
        className={btn}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : null}
        Sign out the others
      </button>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
}

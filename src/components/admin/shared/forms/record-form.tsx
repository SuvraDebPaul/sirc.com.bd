// src/components/admin/shared/forms/record-form.tsx
// What every create and edit form does the same way: keeps the values, knows whether something
// changed, warns before leaving, sends everything as one "payload" to the save action, and after
// a failed save brings the first box to fix into view.
//
//   const form = useRecordForm(initial, saveSomething);
//   <RecordForm form={form} onSubmit={() => form.submit(form.v)} label=… save={{ label: "Save" }}>
//     <TextField {...form.bind("name")} label="Name" />
"use client";

import {
  type ComponentProps,
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { DocSaveState } from "@/lib/admin/shared/document-input";
import { answered } from "@/lib/forms/answered";
import { FormLayout } from "./form-layout";

type KeysWith<T, V> = {
  [K in keyof T]-?: T[K] extends V ? K : never;
}[keyof T] &
  string;

export function useRecordForm<
  T extends object,
  S extends DocSaveState = DocSaveState,
>(initial: T | (() => T), save: (prev: S, data: FormData) => Promise<S>) {
  const uid = useId();
  const [v, setV] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<S, FormData>(
    answered(save) as (prev: Awaited<S>, data: FormData) => Promise<S>,
    {} as Awaited<S>,
  );
  const ref = useFirstError(state);
  useLeaveWarning(dirty && !pending);
  // A save that failed leaves everything unsaved again
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.error) setDirty(true);
  }
  /** Changes some of the values. */
  const patch = (p: Partial<T> | ((prev: T) => Partial<T>)) => {
    setV((prev) => ({ ...prev, ...(typeof p === "function" ? p(prev) : p) }));
    setDirty(true);
  };
  const set = <K extends keyof T>(key: K, value: unknown) =>
    patch({ [key]: value } as Partial<T>);
  const id = (name: string) => `${uid}-${name}`;
  const errors = (state.fieldErrors ?? {}) as Record<string, string>;
  return {
    /** The id of a field's box. */
    id,
    v,
    patch,
    set: set as <K extends keyof T>(key: K, value: T[K]) => void,
    errors,
    /** For a TextField, AreaField or SelectField: ties it to one of the values. */
    bind: (key: KeysWith<T, string | null>) => ({
      id: id(key),
      error: errors[key],
      value: (v[key] as string | null) ?? "",
      onText: (text: string) => set(key, text),
    }),
    /** The same for a value that can be left out (an account, a customer PO). */
    choice: (key: KeysWith<T, string | null>) => ({
      id: id(key),
      error: errors[key],
      value: (v[key] as string | null) ?? "",
      onText: (text: string) => set(key, text || null),
    }),
    /** For an AmountField. */
    amount: (key: KeysWith<T, number>) => ({
      id: id(key),
      error: errors[key],
      value: v[key] as number,
      onChange: (n: number) => set(key, n),
    }),
    state,
    pending,
    dirty,
    ref,
    /** Something changed that isn't one of the values. */
    touch: () => setDirty(true),
    /**
     * Sends it. `more` can add to the form data first (a chosen file, which may take a
     * moment to upload); it stays unsent when that comes back false.
     */
    submit: async (
      payload: unknown,
      more?: (data: FormData) => Promise<boolean>,
    ) => {
      const data = new FormData();
      data.set("payload", JSON.stringify(payload));
      if (more && !(await more(data))) return;
      setDirty(false);
      startTransition(() => action(data));
    },
  };
}

/** The form around a FormLayout, tied to a useRecordForm. */
export function RecordForm({
  form,
  onSubmit,
  children,
  after,
  ...layout
}: {
  form: Pick<
    ReturnType<typeof useRecordForm>,
    "ref" | "state" | "pending" | "dirty"
  >;
  onSubmit: () => void;
  /** Dialogs that belong to the form, outside its sections. */
  after?: ReactNode;
} & Omit<ComponentProps<typeof FormLayout>, "state" | "pending" | "dirty"> & {
    pending?: boolean;
  }) {
  return (
    <form
      ref={form.ref}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!(layout.pending ?? form.pending)) onSubmit();
      }}
    >
      <FormLayout
        state={form.state}
        pending={form.pending}
        dirty={form.dirty}
        {...layout}
      >
        {children}
      </FormLayout>
      {after}
    </form>
  );
}

/** After a failed save, brings the first box to fix into view. Put the ref on the form. */
export function useFirstError(state: { fieldErrors?: object }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.fieldErrors) return;
    const box =
      form.current?.querySelector<HTMLElement>(
        "[aria-invalid=true], [data-invalid] :is(input:not([type=hidden], [hidden]), select, textarea)",
      ) ?? form.current?.querySelector<HTMLElement>("[data-invalid]");
    box?.scrollIntoView({ block: "center" });
    box?.focus({ preventScroll: true });
  }, [state]);
  return form;
}

/** Keeps the browser from leaving with unsaved changes. */
export function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

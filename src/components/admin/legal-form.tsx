// src/components/admin/legal-form.tsx
// Edit a policy page (/privacy, /terms, /returns). Admins only; changes go live on save.
"use client";

import { Check, ExternalLink, Loader2 } from "lucide-react";
import Link from "next/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import type { LegalForEdit } from "@/lib/admin/legal";
import { type LegalFormState, saveLegalPage } from "@/lib/admin/legal-actions";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { RichTextEditor } from "./rich-text-editor";
import { input, primary } from "./styles";

export function LegalForm({ doc }: { doc: LegalForEdit }) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [state, formAction, pending] = useActionState<LegalFormState, FormData>(
    saveLegalPage,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const [summary, setSummary] = useState(doc.summary);
  const [dirty, setDirty] = useState(false);
  const touch = () => setDirty(true);

  useEffect(() => {
    if (state.ok) setDirty(false);
  }, [state]);
  useLeaveWarning(dirty);

  return (
    <form
      noValidate
      onChange={touch}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <input type="hidden" name="slug" value={doc.slug} />
      <div className="min-w-0 space-y-5 rounded-2xl border bg-background p-5 shadow-xs sm:p-6">
        <Field id={id("title")} label="Title" error={errors.title}>
          <input
            id={id("title")}
            name="title"
            defaultValue={doc.title}
            maxLength={80}
            autoComplete="off"
            aria-invalid={Boolean(errors.title)}
            className={cn(input, "h-11 text-base font-medium")}
          />
        </Field>
        <Field
          id={id("summary")}
          label="Summary"
          error={errors.summary}
          hint={`One sentence under the title and in Google. ${summary.length}/240`}
        >
          <textarea
            id={id("summary")}
            name="summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={2}
            maxLength={240}
            aria-invalid={Boolean(errors.summary)}
            className={cn(input, "h-auto resize-y py-2 leading-relaxed")}
          />
        </Field>
        <div className="space-y-1.5">
          <label htmlFor={id("body")} className="block text-sm font-medium">
            Policy text
          </label>
          <RichTextEditor
            id={id("body")}
            name="body"
            label="Policy text"
            initial={doc.body}
            invalid={Boolean(errors.body)}
            onChange={touch}
          />
          {errors.body ? (
            <p className="text-sm text-destructive">{errors.body}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Use headings for each topic. The contact details under the text
              come from Settings.
            </p>
          )}
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <section className="space-y-3 rounded-2xl border bg-background p-5 shadow-xs">
          <h2 className="-mx-5 -mt-5 mb-4 rounded-t-2xl border-b bg-muted/20 px-5 py-3 text-sm font-semibold">
            Save
          </h2>
          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="bumpDate"
              defaultChecked
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              Show today as “Last updated”
              <span className="block text-xs text-muted-foreground">
                Untick for small fixes such as typos.
              </span>
            </span>
          </label>
          <button
            type="submit"
            disabled={pending}
            className={cn(primary, "w-full justify-center")}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            Save changes
          </button>
          {state.error ? (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          ) : state.ok && !dirty ? (
            <output className="flex items-start gap-1.5 text-sm text-emerald-700">
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Saved. The website shows the changes now.
            </output>
          ) : dirty ? (
            <p className="text-sm text-amber-700">Unsaved changes</p>
          ) : null}
          <Link
            href={`/${doc.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            View page
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </Link>
          {doc.updatedAt ? (
            <p className="text-xs text-muted-foreground">
              Last updated{" "}
              {doc.updatedAt.toLocaleDateString("en-GB", {
                dateStyle: "medium",
                timeZone: "Asia/Dhaka",
              })}
            </p>
          ) : null}
        </section>
      </aside>
    </form>
  );
}

// src/components/admin/lead-form.tsx
// Log a quote request by hand (phone call, WhatsApp, walk-in, cold visit…) or correct one:
// where it came from, who it's from, and what they need. Saving can go straight on to
// the quotation.
"use client";

import { Check, FilePlus2, Loader2, Plus, Trash2 } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  contactPreferenceName,
  leadSourceName,
  manualLeadSources,
} from "@/lib/admin/labels";
import { saveLead } from "@/lib/admin/lead-actions";
import type {
  LeadFormOptions,
  LeadFormValues,
  LeadItemInput,
} from "@/lib/leads/form";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { CustomerPicker, LineNameInput } from "./quotation-form";
import { area, btn, card, cardHeader, input, primary } from "./styles";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn(card, "overflow-hidden")}>
      <div className={cn(cardHeader, "rounded-t-2xl")}>
        <div>
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

const newItem = (): LeadItemInput => ({
  key: Math.random().toString(36).slice(2, 10),
  productId: null,
  name: "",
  quantity: 1,
});

const detailHint: Partial<Record<LeadFormValues["source"], string>> = {
  REFERRAL: "Who referred them?",
  EXHIBITION: "Which exhibition or event?",
  COLD_VISIT: "Who visited, and where?",
  OTHER: "Where did it come from?",
};

export function LeadForm({
  initial,
  options,
}: {
  initial: LeadFormValues;
  options: LeadFormOptions;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveLead,
    {},
  );
  const errors = state.fieldErrors ?? {};
  useLeaveWarning(dirty && !pending);
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.error) setDirty(true);
  }
  const website = v.source === "WEBSITE";

  const set = <K extends keyof LeadFormValues>(
    key: K,
    value: LeadFormValues[K],
  ) => {
    setV((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const setItem = (key: string, patch: Partial<LeadItemInput>) =>
    set(
      "items",
      v.items.map((i) => (i.key === key ? { ...i, ...patch } : i)),
    );

  const submit = (next: "lead" | "quote") => {
    const payload = {
      id: v.id,
      customerId: v.customer?.id ?? null,
      source: website ? null : v.source,
      sourceDetail: v.sourceDetail,
      assignedToId: v.assignedToId,
      name: v.name,
      company: v.company,
      phone: v.phone,
      email: v.email,
      city: v.city,
      preferredContact: v.preferredContact,
      items: v.items.map((i) => ({
        productId: i.productId,
        name: i.name,
        quantity: i.quantity,
      })),
      service: v.service,
      categorySlug: v.categorySlug,
      needsCalibration: v.needsCalibration,
      message: v.message,
      next,
    };
    const data = new FormData();
    data.set("payload", JSON.stringify(payload));
    setDirty(false);
    startTransition(() => action(data));
  };

  const text = (
    key: "name" | "company" | "phone" | "email" | "city",
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <Field id={id(key)} label={label} error={errors[key]}>
      <input
        id={id(key)}
        value={v[key]}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={Boolean(errors[key])}
        className={input}
        {...props}
      />
    </Field>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit("lead");
      }}
      className="space-y-6"
    >
      <Section
        title="Where it came from"
        description={
          website
            ? "Sent from the website. The source can't be changed."
            : "How the customer reached you, and who is following it up."
        }
      >
        <div className="space-y-4">
          {website ? null : (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Source</legend>
              <div className="flex flex-wrap gap-2">
                {manualLeadSources.map((s) => (
                  <label
                    key={s}
                    className={cn(
                      "cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-primary/40",
                    )}
                  >
                    <input
                      type="radio"
                      name={id("source")}
                      value={s}
                      checked={v.source === s}
                      onChange={() => set("source", s)}
                      className="sr-only"
                    />
                    {leadSourceName[s]}
                  </label>
                ))}
              </div>
              {errors.source ? (
                <p className="mt-1.5 text-sm text-destructive">
                  {errors.source}
                </p>
              ) : null}
            </fieldset>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("sourceDetail")}
              label="Details (optional)"
              error={errors.sourceDetail}
              hint={
                detailHint[v.source] ??
                "Anything worth remembering about how they found you."
              }
            >
              <input
                id={id("sourceDetail")}
                value={v.sourceDetail}
                maxLength={160}
                onChange={(e) => set("sourceDetail", e.target.value)}
                className={input}
              />
            </Field>
            <Field
              id={id("assignedToId")}
              label="Salesperson"
              error={errors.assignedToId}
              hint="Who follows this up."
            >
              <select
                id={id("assignedToId")}
                value={v.assignedToId ?? ""}
                onChange={(e) => set("assignedToId", e.target.value || null)}
                className={input}
              >
                <option value="">Not assigned</option>
                {options.staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.designation ? ` (${s.designation})` : ""}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </Section>

      <Section
        title="Customer"
        description="Pick someone on file, or type a new contact: saving adds them as a customer, matched by mobile number."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field
              id={id("customer")}
              label="Existing customer"
              error={errors.customer}
            >
              <CustomerPicker
                picked={v.customer}
                onPick={(c) => {
                  setV((prev) => ({
                    ...prev,
                    customer: { id: c.id, label: c.label },
                    name: c.name || prev.name,
                    company: c.company,
                    phone: c.phone || prev.phone,
                    email: c.email,
                  }));
                  setDirty(true);
                }}
                onClear={() => set("customer", null)}
              />
            </Field>
          </div>
          {text("name", "Contact name", {
            maxLength: 120,
            autoComplete: "off",
          })}
          {text("company", "Company", { maxLength: 160, autoComplete: "off" })}
          {text("phone", "Mobile", {
            type: "tel",
            maxLength: 30,
            placeholder: "01712-345678",
            autoComplete: "off",
          })}
          {text("email", "Email", {
            type: "email",
            maxLength: 200,
            autoComplete: "off",
          })}
          {text("city", "City / area", { maxLength: 80 })}
          <Field id={id("pref")} label="Prefers to be contacted by">
            <select
              id={id("pref")}
              value={v.preferredContact}
              onChange={(e) =>
                set(
                  "preferredContact",
                  e.target.value as LeadFormValues["preferredContact"],
                )
              }
              className={input}
            >
              {(
                Object.keys(contactPreferenceName) as Array<
                  keyof typeof contactPreferenceName
                >
              ).map((k) => (
                <option key={k} value={k}>
                  {contactPreferenceName[k]}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Section>

      <Section
        title="What they need"
        description="Search the catalogue or type any item. Prices come later, on the quotation."
      >
        <div className="space-y-4">
          <ul className="space-y-2">
            {v.items.map((item, index) => (
              <li key={item.key} className="flex items-start gap-2">
                <span className="mt-2.5 w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <LineNameInput
                    index={index}
                    value={item.name}
                    linked={Boolean(item.productId)}
                    onText={(name) =>
                      setItem(item.key, { name, productId: null })
                    }
                    onPick={(p) =>
                      setItem(item.key, { name: p.name, productId: p.id })
                    }
                  />
                  {item.productId ? (
                    <span className="mt-1 block text-xs text-emerald-700">
                      From the catalogue
                    </span>
                  ) : null}
                </div>
                <input
                  aria-label={`Quantity for item ${index + 1}`}
                  inputMode="numeric"
                  value={item.quantity || ""}
                  onChange={(e) => {
                    const n = Number.parseInt(
                      e.target.value.replace(/\D/g, ""),
                      10,
                    );
                    setItem(item.key, { quantity: Number.isFinite(n) ? n : 0 });
                  }}
                  className={cn(input, "w-20 text-right tabular-nums")}
                />
                <button
                  type="button"
                  aria-label={`Remove item ${index + 1}`}
                  onClick={() =>
                    set(
                      "items",
                      v.items.length > 1
                        ? v.items.filter((i) => i.key !== item.key)
                        : [newItem()],
                    )
                  }
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {errors.items ? (
            <p className="text-sm text-destructive">{errors.items}</p>
          ) : null}
          <button
            type="button"
            onClick={() => set("items", [...v.items, newItem()])}
            disabled={v.items.length >= 50}
            className={cn(btn, "h-8 text-xs")}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add item
          </button>

          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
            <Field
              id={id("service")}
              label="Service or solution"
              error={errors.service}
            >
              <select
                id={id("service")}
                value={v.service}
                onChange={(e) => set("service", e.target.value)}
                className={input}
              >
                <option value="">None</option>
                {options.services.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.options.map((o) => (
                      <option key={o.slug} value={o.slug}>
                        {o.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
                {v.service &&
                !options.services.some((g) =>
                  g.options.some((o) => o.slug === v.service),
                ) ? (
                  <option value={v.service}>{v.service}</option>
                ) : null}
              </select>
            </Field>
            <label className="flex items-center gap-2.5 self-end pb-2.5 text-sm">
              <input
                type="checkbox"
                checked={v.needsCalibration}
                onChange={(e) => set("needsCalibration", e.target.checked)}
                className="size-4 accent-primary"
              />
              Needs a calibration certificate
            </label>
          </div>
          <Field
            id={id("message")}
            label="Requirement / notes from the conversation"
            error={errors.message}
          >
            <textarea
              id={id("message")}
              rows={4}
              maxLength={4000}
              value={v.message}
              onChange={(e) => set("message", e.target.value)}
              placeholder="Application, ranges, budget, deadline, who decides…"
              aria-invalid={Boolean(errors.message)}
              className={area}
            />
          </Field>
        </div>
      </Section>

      <div className="sticky bottom-4 z-20">
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur sm:px-5",
            dirty && "border-amber-500/40",
          )}
        >
          <div className="mr-auto min-w-0 text-sm">
            {state.error && !pending ? (
              <p role="alert" className="text-destructive">
                {state.error}
              </p>
            ) : (
              <p className="text-muted-foreground">
                {v.reference ? (
                  <span className="font-mono font-semibold text-foreground">
                    {v.reference}
                  </span>
                ) : (
                  <>
                    New lead from{" "}
                    <span className="font-semibold text-foreground">
                      {leadSourceName[v.source]}
                    </span>
                  </>
                )}
                {dirty ? " · unsaved changes" : ""}
              </p>
            )}
          </div>
          <button type="submit" disabled={pending} className={btn}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-4" aria-hidden="true" />
            )}
            {v.id ? "Save changes" : "Save lead"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => submit("quote")}
            className={primary}
          >
            <FilePlus2 className="size-4" aria-hidden="true" />
            Save and create quotation
          </button>
        </div>
      </div>
    </form>
  );
}

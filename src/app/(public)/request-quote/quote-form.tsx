// src/app/(public)/request-quote/quote-form.tsx
"use client";

import { CheckCircle2, Loader2, Send } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useEffectEvent, useRef } from "react";
import { Field, FormAlert, inputClass } from "@/components/forms/field";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { useSiteSettings } from "@/components/site-settings";
import { whatsappLink } from "@/config/site";
import type { ListItem } from "@/lib/cart/store";
import { cn } from "@/lib/utils";
import { submitQuote } from "./actions";
import { initialQuoteState, type QuoteFields } from "./quote-state";

export type QuoteContext = {
  productSlug?: string;
  productName?: string;
  categorySlug?: string;
  categoryName?: string;
  service?: string;
  serviceName?: string;
};

const contactOptions = [
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "PHONE", label: "Phone call" },
  { value: "EMAIL", label: "Email" },
] as const;

export function QuoteForm({
  context = {},
  listItems,
  onSuccess,
  defaultMessage,
}: {
  context?: QuoteContext;
  /** Quote-list mode: these products (with quantities) are sent together. */
  listItems?: ListItem[];
  /** Called once after a request is saved. */
  onSuccess?: () => void;
  /** Starting text for the message box (e.g. from the contact page's ?industry=). */
  defaultMessage?: string;
}) {
  const { contact } = useSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  const [state, formAction, pending] = useActionState(
    submitQuote,
    initialQuoteState,
  );
  const successRef = useRef<HTMLDivElement>(null);

  const announceSuccess = useEffectEvent(() => onSuccess?.());

  // The form is replaced by a shorter message: bring it into view and announce it
  useEffect(() => {
    if (state.status !== "success") return;
    announceSuccess();
    const el = successRef.current;
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [state.status]);

  if (state.status === "success") {
    const about =
      state.productName ?? context.categoryName ?? context.serviceName;
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        className="py-4 text-center outline-none sm:py-6"
      >
        <CheckCircle2
          className="mx-auto size-12 text-emerald-600"
          aria-hidden="true"
        />
        <h2 className="mt-4 font-heading text-2xl font-semibold tracking-tight">
          Request received
        </h2>
        <p className="mt-2 text-muted-foreground">
          An engineer will review it and reply with a written quotation.
        </p>
        <p className="mx-auto mt-6 w-fit rounded-xl border bg-muted/50 px-6 py-3">
          <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Your reference
          </span>
          <span className="font-heading text-2xl font-bold tracking-wider tabular-nums">
            {state.reference}
          </span>
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a
            href={whatsappUrl(
              `Hello SIRC, I just sent quote request ${state.reference}${about ? ` for ${about}` : ""}.`,
            )}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <WhatsAppIcon className="size-4" aria-hidden="true" /> Send
            reference on WhatsApp
          </a>
          <Link
            href="/products"
            className="rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
          >
            Keep browsing
          </Link>
        </div>
      </div>
    );
  }

  const values: Partial<QuoteFields> =
    state.status === "error" ? state.values : {};
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const err = (k: keyof QuoteFields) => errors[k]?.[0];
  const about =
    context.productName ?? context.categoryName ?? context.serviceName;
  const isGeneral = !about && !listItems?.length;

  return (
    <form action={formAction} noValidate className="space-y-8">
      {/* Context comes from the page URL and is re-checked on the server */}
      <input
        type="hidden"
        name="productSlug"
        value={context.productSlug ?? ""}
      />
      <input
        type="hidden"
        name="categorySlug"
        value={context.categorySlug ?? ""}
      />
      <input type="hidden" name="service" value={context.service ?? ""} />
      <input
        type="hidden"
        name="items"
        value={
          listItems?.length
            ? JSON.stringify(
                listItems.map((i) => ({ slug: i.slug, quantity: i.quantity })),
              )
            : ""
        }
      />

      {/* Spam trap: hidden from people, irresistible to bots */}
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 overflow-hidden"
      >
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.status === "error" ? <FormAlert>{state.message}</FormAlert> : null}

      <fieldset className="space-y-4">
        <legend className="font-heading text-lg font-semibold tracking-tight">
          {isGeneral ? "What do you need?" : "Your requirement"}
        </legend>
        {context.productSlug ? (
          <Field label="Quantity" error={err("quantity")} className="max-w-40">
            {(p) => (
              <input
                {...p}
                type="number"
                name="quantity"
                min={1}
                inputMode="numeric"
                defaultValue={values.quantity || "1"}
                className={inputClass}
              />
            )}
          </Field>
        ) : null}
        <Field
          label={
            isGeneral
              ? "Instruments or services you need"
              : "Requirements or questions"
          }
          optional={!isGeneral}
          error={err("message") ?? err("items")}
        >
          {(p) => (
            <textarea
              {...p}
              name="message"
              rows={4}
              defaultValue={values.message ?? defaultMessage}
              placeholder={
                isGeneral
                  ? "e.g. 2 × Fluke 87V multimeters, or calibration of 10 pressure gauges"
                  : "Configuration, accessories, delivery location, deadline…"
              }
              className={cn(inputClass, "h-auto py-2.5")}
            />
          )}
        </Field>
        <label className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3.5 text-sm">
          <input
            type="checkbox"
            name="needsCalibration"
            defaultChecked={
              values.needsCalibration === "on" ||
              context.service === "calibration"
            }
            className="mt-0.5 size-4 accent-primary"
          />
          <span>
            <span className="font-medium">
              I need a calibration certificate
            </span>
            <span className="block text-muted-foreground">
              We calibrate and certify instruments before delivery or in our
              lab.
            </span>
          </span>
        </label>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-heading text-lg font-semibold tracking-tight">
          Your details
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name" error={err("name")}>
            {(p) => (
              <input
                {...p}
                name="name"
                autoComplete="name"
                defaultValue={values.name}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Company" optional error={err("company")}>
            {(p) => (
              <input
                {...p}
                name="company"
                autoComplete="organization"
                defaultValue={values.company}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Mobile number" error={err("phone")}>
            {(p) => (
              <input
                {...p}
                type="tel"
                name="phone"
                autoComplete="tel"
                inputMode="tel"
                placeholder="01712-345678"
                defaultValue={values.phone}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Email" optional error={err("email")}>
            {(p) => (
              <input
                {...p}
                type="email"
                name="email"
                autoComplete="email"
                defaultValue={values.email}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="City / district" optional error={err("city")}>
            {(p) => (
              <input
                {...p}
                name="city"
                autoComplete="address-level2"
                placeholder="e.g. Chattogram"
                defaultValue={values.city}
                className={inputClass}
              />
            )}
          </Field>
        </div>

        <div>
          <p className="text-sm font-medium">How should we reply?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {contactOptions.map((o) => (
              <label
                key={o.value}
                className="cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <input
                  type="radio"
                  name="preferredContact"
                  value={o.value}
                  defaultChecked={
                    (values.preferredContact || "WHATSAPP") === o.value
                  }
                  className="sr-only"
                />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          We use your details only to reply to this request.
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-colors hover:bg-primary/90 disabled:opacity-70"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          {pending ? "Sending…" : "Send request"}
        </button>
      </div>
    </form>
  );
}

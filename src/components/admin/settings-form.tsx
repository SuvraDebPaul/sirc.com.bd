// src/components/admin/settings-form.tsx
// /admin/settings: contact details, company facts, delivery charges and social links in one form.
"use client";

import { Check, Loader2 } from "lucide-react";
import {
  Fragment,
  type ReactNode,
  startTransition,
  useActionState,
  useId,
} from "react";
import { socialNetworks } from "@/config/site";
import type { SettingsValues } from "@/lib/admin/settings";
import {
  type SettingsFormState,
  saveSettings,
} from "@/lib/admin/settings-actions";
import { cn } from "@/lib/utils";
import { PairsField } from "./content-fields";
import { input, primary } from "./taxonomy-forms";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-x-8 gap-y-4 border-b py-8 first:pt-0 last:border-0 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h2 className="font-heading text-base font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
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

export function SettingsForm({ values }: { values: SettingsValues }) {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const [state, formAction, pending] = useActionState<
    SettingsFormState,
    FormData
  >(saveSettings, {});
  const errors = state.fieldErrors ?? {};

  const text = (
    name: string,
    label: string,
    defaultValue: string,
    props: React.InputHTMLAttributes<HTMLInputElement> & {
      hint?: ReactNode;
    } = {},
  ) => {
    const { hint, className, ...rest } = props;
    return (
      <Field
        id={id(name)}
        label={label}
        error={errors[name]}
        hint={hint}
        className={className}
      >
        <input
          id={id(name)}
          name={name}
          defaultValue={defaultValue}
          aria-invalid={Boolean(errors[name])}
          className={input}
          {...rest}
        />
      </Field>
    );
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="rounded-2xl border bg-background p-5 shadow-xs sm:p-8"
    >
      <Section
        title="Contact details"
        description="Shown in the header, footer, contact page, product pages and checkout."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {text("phone", "Phone", values.phone, {
            type: "tel",
            autoComplete: "off",
            hint: "As it should appear, e.g. +880 1335-487308.",
          })}
          {text("whatsapp", "WhatsApp number", values.whatsapp, {
            inputMode: "numeric",
            autoComplete: "off",
            hint: "With the country code, e.g. 8801335487308.",
          })}
        </div>
        {text("email", "Email", values.email, {
          type: "email",
          autoComplete: "off",
        })}
        {text("address", "Address", values.address, { maxLength: 160 })}
        {text("hours", "Opening hours", values.hours, {
          maxLength: 80,
          hint: "e.g. Sat–Thu, 9:00–18:00",
        })}
      </Section>

      <Section
        title="Company"
        description="Shown on the About and Contact pages, under the policies, in the footer and to search engines. Empty boxes are hidden."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {text(
            "legalName",
            "Registered company name",
            values.company.legalName,
            {
              maxLength: 120,
              autoComplete: "off",
              hint: "Leave empty to use S.I.R.C Engineering.",
            },
          )}
          {text("foundedYear", "Founded", values.company.foundedYear, {
            inputMode: "numeric",
            maxLength: 4,
            autoComplete: "off",
            hint: "A year, e.g. 2015. Shown as “Since” on the About page.",
          })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {text(
            "tradeLicence",
            "Trade licence / BIN",
            values.company.tradeLicence,
            {
              maxLength: 80,
              autoComplete: "off",
            },
          )}
          {text("mapUrl", "Map link", values.company.mapUrl, {
            type: "url",
            placeholder: "https://maps.app.goo.gl/…",
            autoComplete: "off",
            hint: "Google Maps link for the address.",
          })}
        </div>
        <PairsField
          name="aboutStats"
          legend="Headline figures (About page)"
          initial={values.company.stats.map((s) => ({
            title: s.value,
            body: s.label,
          }))}
          titleLabel="Figure, e.g. 500+"
          bodyLabel="What it counts, e.g. Instruments calibrated a year"
          addLabel="Add figure"
          max={6}
          error={errors.aboutStats}
          hint="Shown next to the product and brand counts. Use real numbers only."
        />
        <PairsField
          name="aboutValues"
          legend="What you can expect from us (About page)"
          initial={values.company.values}
          titleLabel="Title"
          bodyLabel="A sentence or two"
          addLabel="Add card"
          max={8}
          error={errors.aboutValues}
        />
      </Section>

      <Section
        title="Delivery"
        description="Charged at checkout. Orders already placed keep the fee they were charged."
      >
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-left text-sm [&_td]:px-3 [&_td]:py-2.5 [&_th]:px-3 [&_th]:py-2 [&_th]:text-xs [&_th]:font-medium [&_th]:tracking-wide [&_th]:text-muted-foreground [&_th]:uppercase">
            <thead className="border-b bg-muted/40">
              <tr>
                <th scope="col">Area</th>
                <th scope="col" className="w-32">
                  Fee (৳)
                </th>
                <th scope="col">Delivery time</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {values.delivery.zones.map((z) => (
                <tr key={z.id}>
                  <th
                    scope="row"
                    className="text-sm! font-medium! tracking-normal! text-foreground! normal-case!"
                  >
                    {z.label}
                    {z.district ? (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {z.district} district only
                      </span>
                    ) : null}
                  </th>
                  <td className="align-top">
                    <input
                      name={`fee_${z.id}`}
                      aria-label={`${z.label} fee in taka`}
                      defaultValue={z.fee}
                      inputMode="numeric"
                      aria-invalid={Boolean(errors[`fee_${z.id}`])}
                      className={input}
                    />
                    {errors[`fee_${z.id}`] ? (
                      <p className="mt-1 text-xs text-destructive">
                        {errors[`fee_${z.id}`]}
                      </p>
                    ) : null}
                  </td>
                  <td className="align-top">
                    <input
                      name={`eta_${z.id}`}
                      aria-label={`${z.label} delivery time`}
                      defaultValue={z.eta}
                      maxLength={40}
                      aria-invalid={Boolean(errors[`eta_${z.id}`])}
                      className={input}
                    />
                    {errors[`eta_${z.id}`] ? (
                      <p className="mt-1 text-xs text-destructive">
                        {errors[`eta_${z.id}`]}
                      </p>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {text(
          "freeDeliveryFrom",
          "Free delivery from (৳)",
          values.delivery.freeFrom === null
            ? ""
            : String(values.delivery.freeFrom),
          {
            inputMode: "numeric",
            className: "max-w-xs",
            hint: "Orders at or above this amount ship free. Leave empty to always charge delivery.",
          },
        )}
      </Section>

      <Section
        title="Social links"
        description="Icons in the footer. Leave a box empty to hide that icon."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {socialNetworks.map((n) => (
            <Fragment key={n.key}>
              {text(`social_${n.key}`, n.label, values.social[n.key], {
                type: "url",
                placeholder: "https://",
                autoComplete: "off",
              })}
            </Fragment>
          ))}
        </div>
      </Section>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-5">
        {state.error && !pending ? (
          <p role="alert" className="mr-auto text-sm text-destructive">
            {state.error}
          </p>
        ) : state.ok && !pending ? (
          <output className="mr-auto inline-flex items-center gap-1.5 text-sm text-emerald-700">
            <Check className="size-4" aria-hidden="true" />
            Saved. The website shows the new details now.
          </output>
        ) : values.updatedAt ? (
          <p className="mr-auto text-xs text-muted-foreground">
            Last saved{" "}
            {values.updatedAt.toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Dhaka",
            })}
            {values.updatedBy ? ` by ${values.updatedBy}` : ""}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className={primary}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {pending ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}

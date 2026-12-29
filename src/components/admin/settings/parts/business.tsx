// src/components/admin/settings/parts/business.tsx
// Settings about the business: contact details, the About page and delivery.
"use client";

import { PairsField } from "@/components/admin/settings/content-fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import { socialNetworks } from "@/config/site";
import { Box, type PartProps, two } from "./part";

export function BusinessPart({ values, errors }: PartProps) {
  const c = values.company;
  return (
    <>
      <FormSection
        title="How customers reach you"
        description="On the website, in emails and on your documents."
      >
        <div className={two}>
          <Box
            name="phone"
            label="Phone"
            type="tel"
            value={values.phone}
            errors={errors}
            hint="As it should appear, e.g. +880 1335-487308."
          />
          <Box
            name="whatsapp"
            label="WhatsApp number"
            inputMode="numeric"
            value={values.whatsapp}
            errors={errors}
            hint="With the country code, e.g. 8801335487308."
          />
          <Box
            name="email"
            label="Email"
            type="email"
            value={values.email}
            errors={errors}
          />
          <Box
            name="hours"
            label="Opening hours"
            maxLength={80}
            value={values.hours}
            errors={errors}
            hint="e.g. Sat–Thu, 9:00–18:00"
          />
          <div className="sm:col-span-2">
            <Box
              name="address"
              label="Address"
              maxLength={160}
              value={values.address}
              errors={errors}
            />
          </div>
        </div>
      </FormSection>
      <FormSection
        title="Company"
        description="On the About and Contact pages. Empty boxes are hidden."
      >
        <div className={two}>
          <Box
            name="legalName"
            label="Registered company name"
            maxLength={120}
            value={c.legalName}
            errors={errors}
            hint="Leave empty to use S.I.R.C Engineering."
          />
          <Box
            name="foundedYear"
            label="Founded"
            inputMode="numeric"
            maxLength={4}
            value={c.foundedYear}
            errors={errors}
            hint="A year, e.g. 2015."
          />
          <Box
            name="tradeLicence"
            label="Trade licence / BIN"
            maxLength={80}
            value={c.tradeLicence}
            errors={errors}
            hint="Shown publicly."
          />
          <Box
            name="mapUrl"
            label="Google Maps link"
            type="url"
            placeholder="https://maps.app.goo.gl/…"
            value={c.mapUrl}
            errors={errors}
          />
        </div>
      </FormSection>
      <FormSection
        title="Social links"
        description="Icons at the bottom of the website. Empty boxes are hidden."
      >
        <div className={two}>
          {socialNetworks.map((n) => (
            <Box
              key={n.key}
              name={`social_${n.key}`}
              label={n.label}
              type="url"
              placeholder="https://"
              value={values.social[n.key]}
              errors={errors}
            />
          ))}
        </div>
      </FormSection>
    </>
  );
}

export function AboutPart({ values, errors, onChange }: PartProps) {
  return (
    <>
      <FormSection
        title="Headline figures"
        description="Beside the product and brand counts. Use real numbers only."
      >
        <PairsField
          name="aboutStats"
          legend="Figures"
          initial={values.company.stats.map((s) => ({
            title: s.value,
            body: s.label,
          }))}
          titleLabel="Figure, e.g. 500+"
          bodyLabel="What it counts, e.g. Instruments calibrated a year"
          addLabel="Add figure"
          max={6}
          error={errors.aboutStats}
          onChange={onChange}
        />
      </FormSection>
      <FormSection title="What customers can expect from you">
        <PairsField
          name="aboutValues"
          legend="Cards"
          initial={values.company.values}
          titleLabel="Title"
          bodyLabel="A sentence or two"
          addLabel="Add card"
          max={8}
          error={errors.aboutValues}
          onChange={onChange}
        />
      </FormSection>
    </>
  );
}

export function DeliveryPart({ values, errors }: PartProps) {
  const { zones, freeFrom } = values.delivery;
  return (
    <>
      <FormSection
        title="Charge by area"
        description="Added at checkout. Orders already placed keep their charge."
      >
        <ul className="-my-4 divide-y divide-border/60">
          {zones.map((z) => (
            <li
              key={z.id}
              className="grid gap-x-4 gap-y-3 py-4 sm:grid-cols-[minmax(0,1fr)_9rem_minmax(0,14rem)]"
            >
              <div>
                <p className="text-sm font-semibold">{z.label}</p>
                <p className="text-[13px] text-muted-foreground">
                  {z.district
                    ? `${z.district} district only`
                    : "Every other district"}
                </p>
              </div>
              <Box
                name={`fee_${z.id}`}
                label="Charge"
                unit="৳"
                inputMode="numeric"
                value={String(z.fee)}
                errors={errors}
              />
              <Box
                name={`eta_${z.id}`}
                label="Delivery time"
                maxLength={40}
                value={z.eta}
                errors={errors}
              />
            </li>
          ))}
        </ul>
      </FormSection>
      <FormSection title="Free delivery">
        <div className="max-w-sm">
          <Box
            name="freeDeliveryFrom"
            label="On orders of at least"
            unit="৳"
            inputMode="numeric"
            placeholder="No free delivery"
            value={freeFrom === null ? "" : String(freeFrom)}
            errors={errors}
            hint="Leave empty to always charge delivery."
          />
        </div>
      </FormSection>
    </>
  );
}

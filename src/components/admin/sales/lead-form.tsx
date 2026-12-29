// src/components/admin/sales/lead-form.tsx
// Log a quote request by hand (phone call, WhatsApp, walk-in, cold visit…) or correct one:
// where it came from, who it's from, and what they need. Saving can go straight on to
// the quotation.
"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  AreaField,
  ErrorText,
  Field,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { lineAction } from "@/components/admin/shared/lists/list-line";
import { btn, input } from "@/components/admin/shared/styles";
import { saveLead } from "@/lib/admin/sales/lead-actions";
import {
  contactPreferenceName,
  leadSourceName,
  manualLeadSources,
} from "@/lib/admin/shared/labels";
import type {
  LeadFormOptions,
  LeadFormValues,
  LeadItemInput,
} from "@/lib/leads/form";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { CustomerPicker } from "./customer-picker";
import { LineNameInput } from "./line-name-input";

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
  const form = useRecordForm(initial, saveLead);
  const { id, v, patch, set, bind, errors } = form;

  const website = v.source === "WEBSITE";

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
    form.submit(payload);
  };

  const wanted = v.items.filter((i) => i.name.trim()).length;
  const salesperson = options.staff.find((p) => p.id === v.assignedToId)?.name;

  return (
    <RecordForm
      form={form}
      onSubmit={() => submit("lead")}
      label={v.reference ? `Lead ${v.reference}` : "New lead"}
      figure={v.company || v.name || "No name yet"}
      note={v.company ? v.name : null}
      rows={[
        v.phone && { label: "Mobile", value: v.phone },
        { label: "Came by", value: leadSourceName[v.source] },
        { label: "Salesperson", value: salesperson ?? "Not assigned" },
        {
          label: "Asks for",
          value: wanted ? plural(wanted, "item") : "Nothing listed yet",
        },
      ]}
      save={{ label: v.id ? "Save changes" : "Save lead" }}
      second={{
        label: "Save and create quotation",
        onClick: () => submit("quote"),
      }}
    >
      <FormSection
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
              <legend className="mb-2 text-sm font-medium">
                How they reached you
              </legend>
              <div className="flex flex-wrap gap-2">
                {manualLeadSources.map((s) => (
                  <label
                    key={s}
                    className={
                      "cursor-pointer rounded-lg border bg-background px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground has-checked:border-primary/40 has-checked:bg-primary/[0.09] has-checked:text-primary has-focus-visible:ring-4 has-focus-visible:ring-primary/15"
                    }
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
              <ErrorText className="mt-1.5">{errors.source}</ErrorText>
            </fieldset>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              {...form.bind("sourceDetail")}
              label="Details (optional)"
              hint={
                detailHint[v.source] ??
                "Anything worth remembering about how they found you."
              }
              maxLength={160}
            />
            <SelectField
              {...form.choice("assignedToId")}
              label="Salesperson"
              hint="Who follows this up."
            >
              <option value="">Not assigned</option>
              {options.staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.designation ? ` (${s.designation})` : ""}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
      </FormSection>

      <FormSection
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
                  patch((prev) => ({
                    customer: { id: c.id, label: c.label },
                    name: c.name || prev.name,
                    company: c.company,
                    phone: c.phone || prev.phone,
                    email: c.email,
                  }));
                }}
                onClear={() => set("customer", null)}
              />
            </Field>
          </div>
          <TextField {...bind("name")} label="Contact name" maxLength={120} />
          <TextField {...bind("company")} label="Company" maxLength={160} />
          <TextField
            {...bind("phone")}
            label="Mobile"
            type="tel"
            maxLength={30}
            placeholder="01712-345678"
          />
          <TextField
            {...bind("email")}
            label="Email"
            type="email"
            maxLength={200}
          />
          <TextField {...bind("city")} label="City / area" maxLength={80} />
          <SelectField
            {...bind("preferredContact")}
            label="Prefers to be contacted by"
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
          </SelectField>
        </div>
      </FormSection>

      <FormSection
        title="What they need"
        description="Search the catalogue or type any item. Prices come later, on the quotation."
      >
        <div className="space-y-4">
          <ul className="space-y-3">
            {v.items.map((item, index) => (
              <li key={item.key} className="flex items-start gap-2">
                <span className="mt-2.5 w-4 shrink-0 text-sm text-muted-foreground tabular-nums max-sm:hidden">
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
                    <span className="mt-1 block text-[13px] text-muted-foreground">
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
                    setItem(item.key, {
                      quantity: Number.isFinite(n) ? n : 0,
                    });
                  }}
                  className={cn(input, "w-16 text-right tabular-nums sm:w-20")}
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
                  className={cn(
                    lineAction,
                    "mt-0.5 hover:bg-destructive/5 hover:text-destructive",
                  )}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <ErrorText>{errors.items}</ErrorText>
          <button
            type="button"
            onClick={() => set("items", [...v.items, newItem()])}
            disabled={v.items.length >= 50}
            className={btn}
          >
            <Plus className="size-4" aria-hidden="true" />
            Add item
          </button>

          <div className="grid gap-4 border-t border-border/60 pt-5 sm:grid-cols-2">
            <SelectField {...form.bind("service")} label="Service or solution">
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
            </SelectField>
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
          <AreaField
            {...form.bind("message")}
            label="Notes from the conversation"
            rows={4}
            maxLength={4000}
            placeholder="Application, ranges, budget, deadline, who decides…"
          />
        </div>
      </FormSection>
    </RecordForm>
  );
}

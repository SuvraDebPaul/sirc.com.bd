// src/components/admin/settings-parts.tsx
// The parts of /admin/settings, each shown on its own by settings-form.tsx. Fields keep the
// names the save action expects.
"use client";

import { type ReactNode, useState } from "react";
import { socialNetworks } from "@/config/site";
import type { SettingsValues } from "@/lib/admin/settings";
import { cn } from "@/lib/utils";
import { MAX_REPAIR_MONTHS } from "@/lib/warranty/warranty";
import { PairsField } from "./content-fields";
import { Field } from "./content-form-parts";
import { LetterheadEditor } from "./letterhead-editor";
import { MoneyAccounts } from "./money-accounts";
import { FormSection } from "./purchase-parts";
import { area, btn, input } from "./styles";
import { TermSelect } from "./term-select";
import { TermsEditor } from "./terms-editor";

export type PartProps = {
  values: SettingsValues;
  /** What's wrong with a field, by its name. */
  errors: Record<string, string>;
  /** Changes with every save, to start again from the saved values. */
  saved: string;
  /** For the fields that don't report changes to the form themselves. */
  onChange: () => void;
};

const two = "grid gap-4 sm:grid-cols-2";
const three = "grid gap-4 sm:grid-cols-3";

/** One box. `unit` is written inside its left edge. */
function Box({
  name,
  label,
  value,
  errors,
  hint,
  unit,
  className,
  ...rest
}: {
  name: string;
  label: string;
  value: string;
  errors: Record<string, string>;
  hint?: ReactNode;
  unit?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field id={`s-${name}`} label={label} error={errors[name]} hint={hint}>
      <span className="relative block">
        {unit ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 grid w-9 place-items-center text-sm text-muted-foreground"
          >
            {unit}
          </span>
        ) : null}
        <input
          id={`s-${name}`}
          name={name}
          defaultValue={value}
          autoComplete="off"
          aria-invalid={Boolean(errors[name])}
          className={cn(input, unit && "pl-9 tabular-nums", className)}
          {...rest}
        />
      </span>
    </Field>
  );
}

/** Several lines of text. */
function Lines({
  name,
  label,
  value,
  errors,
  hint,
  rows = 3,
  max,
  placeholder,
}: {
  name: string;
  label: string;
  value: string;
  errors: Record<string, string>;
  hint?: ReactNode;
  rows?: number;
  max?: number;
  placeholder?: string;
}) {
  return (
    <Field id={`s-${name}`} label={label} error={errors[name]} hint={hint}>
      <textarea
        id={`s-${name}`}
        name={name}
        rows={rows}
        maxLength={max}
        defaultValue={value}
        placeholder={placeholder}
        aria-invalid={Boolean(errors[name])}
        className={area}
      />
    </Field>
  );
}

const TERMS_HINT = "A short line ending with “:” prints as a heading.";

/* ------------------------------------------------------------ your business */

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

/* ---------------------------------------------------------------- documents */

const choices = [
  { key: "delivery", field: "Delivery", label: "Delivery" },
  { key: "warranty", field: "Warranty", label: "Warranty" },
  { key: "payment", field: "Payment", label: "Payment" },
] as const;

export function QuotationsPart({ values, errors }: PartProps) {
  const s = values.sales;
  return (
    <>
      <FormSection
        title="New quotations start with"
        description="Each quotation can still be changed."
      >
        <div className={three}>
          <Box
            name="quoteValidDays"
            label="Valid for (days)"
            inputMode="numeric"
            maxLength={3}
            value={String(s.quoteValidDays)}
            errors={errors}
          />
          <Box
            name="quoteVatPercent"
            label="VAT (%)"
            inputMode="decimal"
            maxLength={5}
            placeholder="No VAT line"
            value={s.quoteVatPercent ? String(s.quoteVatPercent) : ""}
            errors={errors}
          />
          <Box
            name="quoteAitPercent"
            label="AIT (%)"
            inputMode="decimal"
            maxLength={5}
            placeholder="No AIT line"
            value={s.quoteAitPercent ? String(s.quoteAitPercent) : ""}
            errors={errors}
          />
        </div>
      </FormSection>
      <FormSection
        title="Delivery, warranty and payment choices"
        description="The lists you pick from on a quotation, one choice per line."
      >
        <div className="grid gap-x-4 gap-y-6 xl:grid-cols-3">
          {choices.map(({ key, field, label }) => {
            const choice = s.quoteChoices[key];
            const preset = `quote${field}Default`;
            return (
              <div key={key} className="space-y-3">
                <Lines
                  name={`quote${field}Options`}
                  label={`${label} choices`}
                  rows={5}
                  max={3000}
                  value={choice.options.join("\n")}
                  errors={errors}
                />
                <Box
                  name={preset}
                  label="Filled in on new quotations"
                  maxLength={160}
                  list={`s-${preset}-list`}
                  placeholder="Nothing"
                  value={choice.preset}
                  errors={errors}
                />
                <datalist id={`s-${preset}-list`}>
                  {choice.options.map((o) => (
                    <option key={o} value={o} />
                  ))}
                </datalist>
              </div>
            );
          })}
        </div>
      </FormSection>
      <FormSection title="Standard wording">
        <div className="space-y-4">
          <Lines
            name="quoteNotes"
            label="Notes under the totals"
            rows={2}
            max={1500}
            value={s.quoteNotes}
            errors={errors}
          />
          <Lines
            name="quoteTerms"
            label="Terms & conditions"
            rows={12}
            max={5000}
            value={s.quoteTerms}
            errors={errors}
            hint={TERMS_HINT}
          />
          <Lines
            name="quoteClosing"
            label="Closing line, under the signature"
            rows={2}
            max={600}
            value={s.quoteClosing}
            errors={errors}
            hint="On every quotation. Leave empty for none."
          />
        </div>
      </FormSection>
    </>
  );
}

/** A start for the invoice terms, to change before saving. */
const SUGGESTED_INVOICE_TERMS = `Payment:
Please pay by the due date shown on this invoice and mention the invoice number. Cheques and bank transfers must be in favor of SIRC Engineering.
VAT & Tax:
If VAT or AIT is deducted at source, please send us the deduction certificate.
Goods Received:
Please check the goods on delivery and tell us about any shortage or damage straight away.
Warranty:
The warranty stated for each item or in our quotation applies. It covers manufacturing defects and operational failures, not physical damage or misuse.`;

export function InvoicesPart({ values, errors, onChange }: PartProps) {
  const s = values.sales;
  const [days, setDays] = useState(s.invoiceTermDays);
  const [choices, setChoices] = useState(s.paymentTerms);
  const [terms, setTerms] = useState(s.invoiceTerms);
  return (
    <>
      <FormSection
        title="New invoices start with"
        description="Also when made from a quotation. Everything here can be changed on each invoice."
      >
        <div className="space-y-4">
          <div className="max-w-sm">
            <Field
              id="s-invoiceTermDays"
              label="Payment terms"
              error={errors.invoiceTermDays}
              hint="Customers with their own terms use theirs."
            >
              <TermSelect
                id="s-invoiceTermDays"
                name="invoiceTermDays"
                terms={choices}
                value={days}
                onChange={setDays}
                invalid={Boolean(errors.invoiceTermDays)}
              />
            </Field>
          </div>
          <Lines
            name="invoiceNotes"
            label="Notes to the customer"
            rows={2}
            max={1500}
            value={s.invoiceNotes}
            errors={errors}
          />
          <Field
            id="s-invoiceTerms"
            label="Terms & conditions"
            error={errors.invoiceTerms}
            hint={TERMS_HINT}
          >
            <textarea
              id="s-invoiceTerms"
              name="invoiceTerms"
              rows={terms ? 10 : 4}
              maxLength={5000}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              placeholder="Empty: invoices from a quotation print its terms, others print none"
              aria-invalid={Boolean(errors.invoiceTerms)}
              className={area}
            />
          </Field>
          {terms.trim() ? null : (
            <button
              type="button"
              onClick={() => {
                setTerms(SUGGESTED_INVOICE_TERMS);
                onChange();
              }}
              className={btn}
            >
              Fill in a suggested text
            </button>
          )}
        </div>
      </FormSection>
      <FormSection
        title="Payment terms to pick from"
        description="On invoices, customers and suppliers. The text is printed on invoices, also on ones made before."
      >
        <TermsEditor
          name="paymentTermOptions"
          initial={s.paymentTerms}
          error={errors.paymentTermOptions}
          onChange={(list) => {
            setChoices(list);
            onChange();
          }}
        />
      </FormSection>
      <FormSection title="Money receipts">
        <Lines
          name="receiptNote"
          label="Note at the bottom of every receipt"
          rows={3}
          max={600}
          value={s.receiptNote}
          errors={errors}
        />
      </FormSection>
      <FormSection title="Delivery challans">
        <div className={two}>
          <Lines
            name="deliveryMethods"
            label="Delivery methods to pick from"
            rows={5}
            max={3000}
            value={s.deliveryMethods.join("\n")}
            errors={errors}
            hint="One per line."
          />
          <Lines
            name="deliveryNote"
            label="Note above the customer's signature"
            rows={5}
            max={600}
            value={s.deliveryNote}
            errors={errors}
          />
        </div>
      </FormSection>
    </>
  );
}

export function WarrantyPart({ values, errors }: PartProps) {
  const s = values.sales;
  return (
    <>
      <FormSection
        title="Products"
        description="For goods with a serial number, made from their delivery challan."
      >
        <div className="space-y-4">
          <div className="max-w-sm">
            <Box
              name="warrantyMonths"
              label="Usual period (months)"
              inputMode="numeric"
              maxLength={3}
              value={String(s.warrantyMonths)}
              errors={errors}
              hint="Used when neither the quotation nor the product says how long."
            />
          </div>
          <Lines
            name="warrantyTerms"
            label="Terms on the certificate"
            rows={12}
            max={5000}
            value={s.warrantyTerms}
            errors={errors}
            hint={`${TERMS_HINT} Empty it to go back to the built-in text.`}
          />
        </div>
      </FormSection>
      <FormSection
        title="Repairs"
        description="For equipment you repaired, whoever sold it."
      >
        <div className="space-y-4">
          <div className="max-w-sm">
            <Box
              name="repairWarrantyMonths"
              label="Usual period (months)"
              inputMode="numeric"
              maxLength={1}
              value={String(s.repairWarrantyMonths)}
              errors={errors}
              hint={`${MAX_REPAIR_MONTHS} months at most.`}
            />
          </div>
          <Lines
            name="repairWarrantyTerms"
            label="Terms on the certificate"
            rows={12}
            max={5000}
            value={s.repairWarrantyTerms}
            errors={errors}
            hint={`${TERMS_HINT} Empty it to go back to the built-in text.`}
          />
        </div>
      </FormSection>
      <FormSection
        title="Repair receipt"
        description="What the customer gets when leaving equipment with you."
      >
        <Lines
          name="repairReceiptNote"
          label="Text above the signatures"
          rows={4}
          max={600}
          value={s.repairReceiptNote}
          errors={errors}
          hint="Empty it to go back to the built-in text."
        />
      </FormSection>
    </>
  );
}

export function LetterheadPart({ values, errors }: PartProps) {
  const s = values.sales;
  const [top, setTop] = useState(String(s.padTopMm));
  const [bottom, setBottom] = useState(String(s.padBottomMm));
  return (
    <FormSection
      title="Letterhead"
      description="Behind quotations, invoices, money receipts and challans. The PDF buttons use it; the PRINT buttons leave it out, for paper that already has it."
    >
      <LetterheadEditor
        url={s.letterheadUrl}
        top={Number(top) || 0}
        bottom={Number(bottom) || 0}
      >
        <div className={two}>
          <Box
            name="padTopMm"
            label="Keep clear at the top (mm)"
            inputMode="numeric"
            maxLength={3}
            value={String(s.padTopMm)}
            errors={errors}
            onInput={(e) => setTop(e.currentTarget.value)}
          />
          <Box
            name="padBottomMm"
            label="Keep clear at the bottom (mm)"
            inputMode="numeric"
            maxLength={3}
            value={String(s.padBottomMm)}
            errors={errors}
            onInput={(e) => setBottom(e.currentTarget.value)}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          The shaded parts of the picture, where nothing is printed. Measure the
          header and footer of your pad.
        </p>
      </LetterheadEditor>
    </FormSection>
  );
}

type Counter = SettingsValues["invoiceCounter"];

const numberGroups = [
  {
    title: "Selling",
    rows: [
      ["quote", "Quotations", "quoteCounter"],
      ["delivery", "Delivery challans", "deliveryCounter"],
      ["repairJob", "Repair jobs", "repairJobCounter"],
      ["warranty", "Warranty certificates", "warrantyCounter"],
      [
        "repairWarranty",
        "Repair warranty certificates",
        "repairWarrantyCounter",
      ],
      ["invoice", "Invoices", "invoiceCounter"],
      ["payment", "Money receipts", "paymentCounter"],
      ["creditNote", "Credit notes", "creditNoteCounter"],
      ["refund", "Refunds to customers", "refundCounter"],
    ],
  },
  {
    title: "Buying",
    rows: [
      ["purchase", "Purchase orders", "purchaseCounter"],
      ["supplierPayment", "Payments to suppliers", "supplierPaymentCounter"],
      ["expense", "Expenses", "expenseCounter"],
      [
        "supplierCredit",
        "Credit notes from suppliers",
        "supplierCreditCounter",
      ],
      ["supplierRefund", "Refunds from suppliers", "supplierRefundCounter"],
    ],
  },
] as const;

export const NumbersPart = ({ values, errors, saved }: PartProps) =>
  numberGroups.map((g) => (
    <FormSection
      key={g.title}
      title={g.title}
      description="The number the next one gets. After that it counts up by itself."
    >
      <ul className="-my-3 divide-y divide-border/60">
        {g.rows.map(([field, label, key]) => (
          <NumberRow
            key={`${field}-${saved}`}
            field={field}
            label={label}
            counter={values[key]}
            errors={errors}
          />
        ))}
      </ul>
    </FormSection>
  ));

/** One kind of document: its next number, and the boxes behind it when it has to change. */
function NumberRow({
  field,
  label,
  counter,
  errors,
}: {
  field: string;
  label: string;
  counter: Counter;
  errors: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  // Until it's changed here it follows the saved number, which moves on with every document
  const [edit, setEdit] = useState<Record<
    "Prefix" | "Next" | "Digits",
    string
  > | null>(null);
  const saved = {
    Prefix: counter.prefix,
    Next: String(counter.next),
    Digits: String(counter.digits),
  };
  const v = edit ?? saved;
  const boxes = [
    { key: "Prefix", label: "Starts with", max: 12 },
    { key: "Next", label: "Next number", max: 9 },
    { key: "Digits", label: "Digits", max: 2 },
  ] as const;
  const wrong = boxes.some((b) => errors[`${field}${b.key}`]);
  const show = open || wrong;
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 sm:grid sm:flex-1 sm:grid-cols-2 sm:items-center sm:gap-4">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-sm font-semibold break-all tabular-nums">
            {v.Prefix}
            {v.Next.padStart(Number(v.Digits) || 0, "0")}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={show}
          onClick={() => setOpen(!show)}
          className="h-8 shrink-0 rounded-lg px-3 text-[13px] font-medium text-primary outline-none hover:bg-primary/[0.07] focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          {show ? "Close" : "Change"}
          <span className="sr-only">: {label}</span>
        </button>
      </div>
      {/* So the save leaves alone the numbers that weren't changed here */}
      <input
        type="hidden"
        name={`${field}Was`}
        value={`${saved.Prefix}|${saved.Next}|${saved.Digits}`}
      />
      <div className={cn(three, "mt-3 pb-1", !show && "hidden")}>
        {boxes.map((b) => {
          const name = `${field}${b.key}`;
          return (
            <Field
              key={b.key}
              id={`s-${name}`}
              label={b.label}
              error={errors[name]}
              hint={
                b.key === "Next"
                  ? "Coming from Zoho: its last number + 1."
                  : b.key === "Digits"
                    ? "Filled up with zeros."
                    : undefined
              }
            >
              <input
                id={`s-${name}`}
                name={name}
                value={v[b.key]}
                maxLength={b.max}
                inputMode={b.key === "Prefix" ? undefined : "numeric"}
                autoComplete="off"
                aria-invalid={Boolean(errors[name])}
                onChange={(e) => setEdit({ ...v, [b.key]: e.target.value })}
                className={cn(input, "tabular-nums")}
              />
            </Field>
          );
        })}
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------- office */

export function MoneyPart({ values, errors }: PartProps) {
  const s = values.sales;
  return (
    <>
      <MoneyAccounts accounts={values.moneyAccounts} />
      <FormSection
        title="Lists to pick from"
        description="One per line. Payments and expenses already recorded keep their wording."
      >
        <div className={two}>
          <Lines
            name="paymentModes"
            label="Ways of paying"
            rows={9}
            max={3000}
            value={s.paymentModes.join("\n")}
            errors={errors}
          />
          <Lines
            name="expenseCategories"
            label="Expense categories"
            rows={9}
            max={3000}
            value={s.expenseCategories.join("\n")}
            errors={errors}
          />
        </div>
      </FormSection>
    </>
  );
}

export function EmailsPart({ values, errors }: PartProps) {
  const s = values.sales;
  return (
    <>
      {values.mailReady ? null : (
        <p className="rounded-xl border border-amber-500/30 bg-amber-50/70 px-4 py-3 text-sm text-amber-950">
          <span className="font-semibold">No emails are going out yet.</span>{" "}
          The server needs its <code>SMTP_</code> and <code>MAIL_FROM</code>{" "}
          settings (see .env.example).
        </p>
      )}
      <FormSection
        title="When something comes in"
        description="An email for every new order, new lead and accepted quotation."
      >
        <Lines
          name="alertEmails"
          label="Send it to"
          rows={3}
          placeholder="sales@sirc.com.bd"
          value={s.alertEmails.join("\n")}
          errors={errors}
          hint="One address per line, up to 10. Leave empty for no emails."
        />
      </FormSection>
      <FormSection
        title="Every morning"
        description="The to-do list between 8 and 9, when something is waiting. It shows customer names and amounts."
      >
        <div className="space-y-4">
          <Lines
            name="reminderEmails"
            label="Send it to"
            rows={3}
            placeholder="sales@sirc.com.bd"
            value={s.reminderEmails.join("\n")}
            errors={errors}
            hint={
              values.cronReady
                ? "One address per line. Leave empty to switch it off."
                : "Not running yet: the server needs a CRON_SECRET variable (see .env.example). Until then an admin can send the list from the To do page."
            }
          />
          <div className="max-w-sm">
            <Box
              name="reminderDays"
              label="Remind about unanswered leads and quotations after (days)"
              inputMode="numeric"
              maxLength={2}
              value={String(s.reminderDays)}
              errors={errors}
            />
          </div>
        </div>
      </FormSection>
    </>
  );
}

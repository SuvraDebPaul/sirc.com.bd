// src/components/admin/settings/parts/sales.tsx
// Settings for quotations, invoices and warranties.
"use client";

import { useState } from "react";
import { TermsEditor } from "@/components/admin/settings/terms-editor";
import { AreaField, Field } from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import { TermSelect } from "@/components/admin/shared/forms/term-select";
import { btn } from "@/components/admin/shared/styles";
import { MAX_REPAIR_MONTHS } from "@/lib/warranty/warranty";
import { Box, Lines, type PartProps, TERMS_HINT, three, two } from "./part";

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
          <AreaField
            id="s-invoiceTerms"
            label="Terms & conditions"
            error={errors.invoiceTerms}
            hint={TERMS_HINT}
            name="invoiceTerms"
            rows={terms ? 10 : 4}
            maxLength={5000}
            value={terms}
            onText={setTerms}
            placeholder="Empty: invoices from a quotation print its terms, others print none"
          />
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

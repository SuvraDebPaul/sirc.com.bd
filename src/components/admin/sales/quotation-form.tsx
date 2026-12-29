// src/components/admin/sales/quotation-form.tsx
// The quotation and invoice editor: who it's for, the priced lines (quotation-line.tsx),
// discount / delivery / VAT / AIT with live totals, notes, terms and who signs it. Saves through
// saveQuotation or saveInvoice, which recalculate everything on the server.
"use client";

import { Plus } from "lucide-react";
import { AmountInput } from "@/components/admin/shared/forms/amount-input";
import { AmountField } from "@/components/admin/shared/forms/choice-fields";
import {
  AreaField,
  Field,
  GivenField,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import type { SummaryRow } from "@/components/admin/shared/forms/form-layout";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { SuggestInput } from "@/components/admin/shared/forms/suggest-input";
import { TermSelect } from "@/components/admin/shared/forms/term-select";
import { btn } from "@/components/admin/shared/styles";
import { saveInvoice } from "@/lib/admin/sales/invoice-actions";
import {
  type QuotationSaveState,
  saveQuotation,
} from "@/lib/admin/sales/quotation-actions";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import { missingOrigin } from "@/lib/documents/text";
import { dueDateFor, type PaymentTerm } from "@/lib/invoices/terms";
import { contactLabel, type QuoteContact } from "@/lib/quotations/contacts";
import {
  type InvoiceFields,
  isNewPrice,
  keepsDetails,
  MAX_QUOTE_LINES,
  type QuotationFormValues,
  type QuotationLineInput,
  type QuoteSigner,
} from "@/lib/quotations/form";
import {
  formatPercent,
  quotationTotals,
  takaInWords,
} from "@/lib/quotations/totals";
import { ContactPicker } from "./contact-fields";
import { CustomerPicker } from "./customer-picker";
import { DocumentLines } from "./document-lines";
import { blankLine, QuotationLine } from "./quotation-line";

const units = ["pcs", "set", "nos", "pair", "lot", "unit", "meter", "job"];

/** Invoice#, order number, date, terms and due date. */
function InvoiceHeader({
  inv,
  terms,
  number,
  errors,
  id,
  onChange,
}: {
  inv: InvoiceFields;
  terms: PaymentTerm[];
  number: string | null;
  errors: Record<string, string>;
  id: (n: string) => string;
  onChange: (patch: Partial<InvoiceFields>) => void;
}) {
  const bind = (key: "orderNumber" | "invoiceDate" | "dueDate") => ({
    id: id(key),
    error: errors[key],
    value: inv[key],
    onText: (text: string) => onChange({ [key]: text }),
  });
  return (
    <>
      <GivenField label="Invoice number" value={number ?? "Given when saved"} />
      <TextField
        {...bind("orderNumber")}
        label="Order number"
        hint="Our quotation number or the customer's PO. Empty hides it."
        wide
        maxLength={60}
      />
      <TextField {...bind("invoiceDate")} label="Invoice date" type="date" />
      <Field id={id("termDays")} label="Terms" error={errors.termDays}>
        <TermSelect
          id={id("termDays")}
          terms={terms}
          value={inv.termDays}
          onChange={(termDays) => onChange({ termDays })}
          invalid={Boolean(errors.termDays)}
        />
      </Field>
      <TextField
        {...bind("dueDate")}
        label="Due date"
        hint={
          inv.dueDate ? `Payment due ${formatDay(inv.dueDate)}.` : undefined
        }
        type="date"
        min={inv.invoiceDate}
      />
    </>
  );
}

/** What the save action needs, from what's on the screen. */
function payloadOf(v: QuotationFormValues) {
  const inv = v.invoice;
  const shared = {
    id: v.id,
    customerId: v.customer?.id ?? null,
    name: v.name,
    company: v.company,
    phone: v.phone,
    email: v.email,
    address: v.address,
    attention: v.attention,
    subject: v.subject,
    lines: v.lines.map((l) => ({
      productId: l.productId,
      name: l.name,
      imageUrl: l.imageUrl,
      highlights: l.highlights,
      inTheBox: l.inTheBox,
      model: l.model,
      brand: l.brand,
      origin: l.origin,
      details: l.details,
      unit: l.unit,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      taxable: l.taxable,
      keepDetails: keepsDetails(l),
      keepPrice: isNewPrice(l) && l.keepPrice === true,
    })),
    discount: v.discount,
    discountPercent: v.discountPercent,
    deliveryFee: v.deliveryFee,
    adjustment: v.adjustment,
    adjustmentLabel: v.adjustmentLabel,
    vatPercent: v.vatPercent,
    aitPercent: v.aitPercent,
    notes: v.notes,
    terms: v.terms,
    signedById: v.signedById,
  };
  return inv
    ? {
        ...shared,
        invoiceDate: inv.invoiceDate,
        termDays: inv.termDays,
        dueDate: inv.dueDate,
        orderNumber: inv.orderNumber,
        quotationId: inv.quotationId,
        orderId: inv.orderId,
      }
    : {
        ...shared,
        quoteRequestId: v.quoteRequestId,
        repairIds: v.repairs?.map((r) => r.id) ?? [],
        reference: v.reference,
        quoteDate: v.quoteDate,
        validUntil: v.validUntil,
        deliveryTime: v.deliveryTime,
        warranty: v.warranty,
        paymentTerms: v.paymentTerms,
      };
}

const minus = (n: number) =>
  `${n < 0 ? "−\u202f" : ""}${formatPrice(Math.abs(n))}`;

/** The dark card's lines: how the total comes about. */
function summaryRows(
  v: QuotationFormValues,
  totals: ReturnType<typeof quotationTotals>,
): (SummaryRow | false | 0 | "" | undefined)[] {
  const who = v.company || v.name;
  const paid = v.invoice?.amountPaid;
  return [
    who && { label: "For", value: who },
    { label: "Items", value: v.lines.filter((l) => l.name.trim()).length },
    { label: "Subtotal", value: formatPrice(totals.subtotal) },
    totals.discount && {
      label: `Discount${v.discountPercent ? ` ${formatPercent(v.discountPercent)}%` : ""}`,
      value: minus(-totals.discount),
    },
    {
      label: "Delivery",
      value: totals.deliveryFee ? formatPrice(totals.deliveryFee) : "Free",
    },
    v.vatPercent > 0 && {
      label: `VAT ${formatPercent(v.vatPercent)}%`,
      value: formatPrice(totals.vatAmount),
    },
    v.aitPercent > 0 && {
      label: `AIT ${formatPercent(v.aitPercent)}%`,
      value: formatPrice(totals.aitAmount),
    },
    totals.adjustment && {
      label: v.adjustmentLabel || "Adjustment",
      value: minus(totals.adjustment),
    },
    paid && { label: "Already paid", value: minus(-paid) },
    paid && {
      label: "Left to pay",
      value: minus(totals.total - paid),
      strong: true,
    },
  ];
}

export function QuotationForm({
  initial,
  signers,
}: {
  initial: QuotationFormValues;
  signers: QuoteSigner[];
}) {
  const form = useRecordForm<QuotationFormValues, QuotationSaveState>(
    initial,
    initial.invoice ? saveInvoice : saveQuotation,
  );
  const { id, v, patch, set, bind, errors } = form;
  const inv = v.invoice;
  const word = inv ? "invoice" : "quotation";

  /** Invoice date or terms changed: the due date follows. */
  const setInvoice = (change: Partial<InvoiceFields>) =>
    patch((prev) => {
      if (!prev.invoice) return {};
      const next = { ...prev.invoice, ...change };
      if (("invoiceDate" in change || "termDays" in change) && next.invoiceDate)
        next.dueDate = dueDateFor(next.invoiceDate, next.termDays);
      return { invoice: next };
    });
  const setLine = (key: string, change: Partial<QuotationLineInput>) =>
    patch((prev) => ({
      lines: prev.lines.map((l) => (l.key === key ? { ...l, ...change } : l)),
    }));

  /** Addresses the document to this person at the customer. */
  const addressTo = (c: QuoteContact, contacts: QuoteContact[]) =>
    patch({
      contacts,
      name: c.name,
      // Without a mobile of their own, the customer's main number
      phone: c.phone || (contacts[0]?.phone ?? ""),
      email: c.email,
      // Follows the contact, unless it was typed by hand or left empty on purpose
      ...(v.contacts.some((x) => contactLabel(x) === v.attention)
        ? { attention: contactLabel(c) }
        : {}),
    });
  const attentionOptions =
    v.company || v.contacts.length > 1
      ? [...new Set(v.contacts.map(contactLabel))]
      : [];

  const totals = quotationTotals(v.lines, {
    discount: v.discount,
    discountPercent: v.discountPercent,
    deliveryFee: v.deliveryFee,
    vatPercent: v.vatPercent,
    aitPercent: v.aitPercent,
    adjustment: v.adjustment,
  });
  const noOrigin = missingOrigin(v.lines).length;
  const partTaxed =
    v.lines.some((l) => !l.taxable) && Boolean(v.vatPercent || v.aitPercent);
  const byPercent = v.discountPercent !== null;
  const addLine =
    v.lines.length < MAX_QUOTE_LINES
      ? () => set("lines", [...v.lines, blankLine()])
      : undefined;

  /** A box with ready-made texts from Settings. */
  const choice = (
    key: "deliveryTime" | "warranty" | "paymentTerms",
    label: string,
    options: string[],
    maxLength: number,
  ) => (
    <Field
      id={id(key)}
      label={label}
      error={errors[key]}
      hint={
        options.length
          ? "Pick from the list or type your own. Empty hides it."
          : "Empty hides it. Add ready-made choices in Settings."
      }
    >
      <SuggestInput
        id={id(key)}
        value={v[key]}
        options={options}
        invalid={Boolean(errors[key])}
        listLabel={`${label.toLowerCase()} choices`}
        maxLength={maxLength}
        onChange={(text) => set(key, text)}
      />
    </Field>
  );

  return (
    <RecordForm
      form={form}
      onSubmit={() => form.submit(payloadOf(v))}
      label={inv ? "Invoice total" : "Quotation total"}
      figure={formatPrice(totals.total)}
      note={totals.total > 0 ? takaInWords(totals.total) : null}
      rows={summaryRows(v, totals)}
      extra={
        noOrigin || partTaxed ? (
          <>
            {partTaxed ? (
              <p>
                VAT/AIT worked out on {formatPrice(totals.taxBase)} (ticked
                items only).
              </p>
            ) : null}
            {noOrigin ? (
              <p className="font-medium text-amber-200">
                {noOrigin} item{noOrigin === 1 ? " has" : "s have"} no country
                of origin.
              </p>
            ) : null}
          </>
        ) : null
      }
      save={{ label: v.id ? "Save changes" : `Save ${word}` }}
    >
      {v.status === "SENT" || v.status === "PARTIALLY_PAID" ? (
        <p className="rounded-[1.125rem] border border-amber-500/30 bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
          This {word} has already been sent. Saving changes it for the customer
          too: their link and PDF will show the new version.
        </p>
      ) : null}

      <FormSection
        title="Customer"
        description={
          v.requestRef
            ? `Answering lead ${v.requestRef}.`
            : v.customer
              ? `Saved under ${v.customer.label.replace(/\.$/, "")}. For another customer, use Change or Clear.`
              : "Pick a customer, or type a new one: they're matched by mobile number."
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <CustomerPicker
              picked={v.customer}
              onPick={(c) =>
                patch({
                  customer: { id: c.id, label: c.label },
                  company: c.company,
                  name: c.name,
                  phone: c.phone,
                  email: c.email,
                  address: c.address,
                  contacts: c.contacts,
                  attention:
                    c.company && c.contacts[0]
                      ? contactLabel(c.contacts[0])
                      : "",
                  ...(inv
                    ? {
                        invoice: {
                          ...inv,
                          termDays: c.paymentTermDays,
                          dueDate: dueDateFor(
                            inv.invoiceDate,
                            c.paymentTermDays,
                          ),
                        },
                      }
                    : {}),
                })
              }
              onClear={() =>
                patch({
                  customer: null,
                  company: "",
                  name: "",
                  phone: "",
                  email: "",
                  address: "",
                  attention: "",
                  contacts: [],
                })
              }
            />
          </div>
          {v.customer ? (
            <div className="sm:col-span-2">
              <ContactPicker
                customerId={v.customer.id}
                contacts={v.contacts}
                name={v.name}
                phone={v.phone}
                email={v.email}
                word={word}
                onPick={(c) => addressTo(c, v.contacts)}
                onAdded={(c) => addressTo(c, [...v.contacts, c])}
              />
            </div>
          ) : null}
          <TextField
            {...bind("company")}
            label="Company"
            hint="Leave empty for a private customer."
            maxLength={120}
          />
          <TextField {...bind("name")} label="Contact name" maxLength={80} />
          <TextField
            {...bind("phone")}
            label="Mobile number"
            type="tel"
            placeholder="01712-345678"
            // A different number may belong to someone else: saving links by mobile
            onText={(phone) => patch({ phone, customer: null })}
          />
          <TextField
            {...bind("email")}
            label="Email"
            hint={`Needed to email the ${word}.`}
            type="email"
            maxLength={120}
          />
          <AreaField
            {...bind("address")}
            label="Address"
            hint="One line per row, as it should print."
            wide
            rows={3}
            maxLength={300}
          />
          {/* Invoices don't print these two */}
          {inv ? null : (
            <Field
              id={id("attention")}
              label="Kind attention"
              error={errors.attention}
              hint={
                attentionOptions.length
                  ? "Pick from the list, or type any name. Empty hides it."
                  : "Printed above the items. Empty hides it."
              }
            >
              <SuggestInput
                id={id("attention")}
                value={v.attention}
                options={attentionOptions}
                invalid={Boolean(errors.attention)}
                listLabel="contacts on file"
                maxLength={120}
                placeholder="e.g. Mr. Mahmudul Alam"
                onChange={(attention) => set("attention", attention)}
              />
            </Field>
          )}
        </div>
      </FormSection>

      <FormSection title={inv ? "Invoice details" : "Quotation details"}>
        <div className="grid gap-4 sm:grid-cols-3">
          {inv ? (
            <InvoiceHeader
              terms={v.choices.terms}
              inv={inv}
              number={v.number}
              errors={errors}
              id={id}
              onChange={setInvoice}
            />
          ) : (
            <>
              <TextField
                {...bind("quoteDate")}
                label="Quotation date"
                type="date"
              />
              <TextField
                {...bind("validUntil")}
                label="Valid until"
                hint={
                  v.validUntil
                    ? `Prices hold until ${formatDay(v.validUntil)}.`
                    : undefined
                }
                type="date"
                min={v.quoteDate}
              />
              <GivenField
                label="Quotation number"
                value={v.number ?? "Given when saved"}
              />
              <div className="sm:col-span-3">
                <TextField
                  {...bind("reference")}
                  label="Customer reference"
                  maxLength={80}
                  list={v.requestRef ? id("reference-list") : undefined}
                  placeholder={
                    v.requestRef
                      ? `e.g. their enquiry, tender or PO number (empty shows ${v.requestRef})`
                      : "e.g. their enquiry, tender or PO number"
                  }
                  hint={
                    v.requestRef
                      ? `Printed as “Customer Reference”. Pick the lead number ${v.requestRef}, or type the customer's own number. Empty prints the lead number.`
                      : "Printed as “Customer Reference”. Empty hides it."
                  }
                >
                  {v.requestRef ? (
                    <datalist id={id("reference-list")}>
                      <option value={v.requestRef} />
                    </datalist>
                  ) : null}
                </TextField>
              </div>
            </>
          )}
          <div className="sm:col-span-3">
            <SelectField
              {...form.choice("signedById")}
              label="Salesperson"
              hint={`Signs the ${word}: name, designation and contact number come from their staff account.`}
            >
              {signers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.designation ? `${p.name} (${p.designation})` : p.name}
                </option>
              ))}
              <option value="">No name (“Sales team”)</option>
            </SelectField>
          </div>
          {inv ? null : (
            <div className="sm:col-span-3">
              <TextField
                {...bind("subject")}
                label="Subject"
                hint="Empty hides it."
                maxLength={200}
                placeholder="e.g. Quotation for geotechnical lab instruments repair & calibration"
              />
            </div>
          )}
        </div>
      </FormSection>

      <FormSection
        title="Items"
        description="Type to search the catalogue: picking a product fills in its picture, details and price. Everything stays editable."
        actions={
          <button
            type="button"
            disabled={!addLine}
            onClick={addLine}
            className={btn}
          >
            <Plus className="size-4" aria-hidden="true" />
            Add item
          </button>
        }
      >
        <DocumentLines
          lines={v.lines}
          error={errors.lines}
          onLines={(lines) => set("lines", lines)}
          onAdd={addLine}
        >
          {(l, i) => (
            <QuotationLine
              line={l}
              index={i}
              id={(name) => id(`${name}-${l.key}`)}
              word={word}
              units={id("units")}
              onChange={(change) => setLine(l.key, change)}
            />
          )}
        </DocumentLines>
        <datalist id={id("units")}>
          {units.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </FormSection>

      <FormSection
        title="Discount, delivery and tax"
        description="The totals follow as you type."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id={id("discount")}
            label={byPercent ? "Discount (%)" : "Discount (৳)"}
            error={errors.discount ?? errors.discountPercent}
          >
            <div className="flex">
              <AmountInput
                key={byPercent ? "percent" : "taka"}
                id={id("discount")}
                decimals={byPercent ? 2 : 0}
                max={byPercent ? 50 : undefined}
                value={v.discountPercent ?? v.discount}
                onChange={(n) =>
                  patch(byPercent ? { discountPercent: n } : { discount: n })
                }
                aria-invalid={Boolean(errors.discount)}
                className="rounded-r-none"
              />
              <button
                type="button"
                onClick={() =>
                  patch({ discountPercent: byPercent ? null : 0, discount: 0 })
                }
                title="Switch between a percentage and an amount"
                className="h-10 shrink-0 rounded-r-lg border border-l-0 bg-muted/40 px-3 text-sm font-medium hover:bg-muted"
              >
                {byPercent ? "%" : "৳"}
              </button>
            </div>
          </Field>
          <AmountField
            {...form.amount("deliveryFee")}
            label="Delivery (৳)"
            decimals={0}
            placeholder="0 = free"
            className="text-right"
          />
          <AmountField
            {...form.amount("vatPercent")}
            label="VAT (%)"
            hint="Empty or 0 hides the line (prices include VAT)."
            max={50}
            className="text-right"
          />
          <AmountField
            {...form.amount("aitPercent")}
            label="AIT (%)"
            hint="Empty or 0 hides the line."
            max={50}
            className="text-right"
          />
          <TextField
            {...bind("adjustmentLabel")}
            label="Adjustment label"
            hint="e.g. Rounding off."
            maxLength={40}
            placeholder="Adjustment"
          />
          <AmountField
            {...form.amount("adjustment")}
            label="Adjustment (৳)"
            hint="Plus or minus, e.g. -43 to round down. 0 hides it."
            decimals={0}
            negative
            max={10_000_000}
            className="text-right"
          />
        </div>
      </FormSection>

      <FormSection
        title={inv ? "Notes and terms" : "Delivery, payment, notes and terms"}
        description={`Printed under the prices. Anything left empty is left off the ${word}.`}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {inv ? null : (
            <>
              {choice("deliveryTime", "Delivery time", v.choices.delivery, 120)}
              {choice("warranty", "Warranty", v.choices.warranty, 120)}
              {choice("paymentTerms", "Payment", v.choices.payment, 160)}
            </>
          )}
          <AreaField
            {...bind("notes")}
            label="Notes"
            hint={
              inv
                ? "Printed under the totals, e.g. a thank-you or bank details."
                : "A short note under the totals, e.g. what the price covers."
            }
            wide
            rows={2}
            maxLength={1500}
          />
          <AreaField
            {...bind("terms")}
            label="Terms & conditions"
            hint="A short line ending with “:” prints as a heading. Starts from the standard terms in Settings."
            wide
            rows={8}
            maxLength={5000}
          />
        </div>
      </FormSection>
    </RecordForm>
  );
}

// src/components/admin/settings/parts/documents.tsx
// The letterhead, document numbers, money accounts and emails.
"use client";

import { useState } from "react";
import { MoneyAccounts } from "@/components/admin/accounts/money-accounts";
import { LetterheadEditor } from "@/components/admin/settings/letterhead-editor";
import { TextField } from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import type { SettingsValues } from "@/lib/admin/settings/settings";
import { cn } from "@/lib/utils";
import { Box, Lines, type PartProps, three, two } from "./part";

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
            <TextField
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
              name={name}
              value={v[b.key]}
              maxLength={b.max}
              inputMode={b.key === "Prefix" ? undefined : "numeric"}
              autoComplete="off"
              onText={(text) => setEdit({ ...v, [b.key]: text })}
              className="tabular-nums"
            />
          );
        })}
      </div>
    </li>
  );
}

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

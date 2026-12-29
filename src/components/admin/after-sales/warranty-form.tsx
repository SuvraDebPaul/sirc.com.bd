// src/components/admin/after-sales/warranty-form.tsx
// A repair warranty certificate, new or corrected, and corrections on a product's one (which
// is made from its challan).
"use client";

import { CustomerFields } from "@/components/admin/sales/customer-picker";
import {
  AreaField,
  GivenField,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { saveWarranty } from "@/lib/admin/after-sales/warranty-actions";
import { formatDay } from "@/lib/dates";
import { serialList } from "@/lib/deliveries/form";
import { plural } from "@/lib/todo/todo";
import {
  maxMonths,
  periodText,
  type WarrantyFormValues,
  warrantyEnd,
} from "@/lib/warranty/warranty";

const isDay = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
const two = "grid gap-4 sm:grid-cols-2";

export function WarrantyForm({
  initial,
  signers,
}: {
  initial: WarrantyFormValues;
  signers: { id: string; name: string; designation: string | null }[];
}) {
  // The period stays text while it's typed
  const form = useRecordForm(
    { ...initial, months: String(initial.months) },
    saveWarranty,
  );
  const { v, patch, bind } = form;
  const { months } = v;

  const repair = v.kind === "REPAIR";
  const most = maxMonths(v.kind);
  const n = Number(months);
  const goodMonths = /^\d{1,3}$/.test(months) && n >= 1 && n <= most;
  const until =
    goodMonths && isDay(v.startDate) ? warrantyEnd(v.startDate, n) : null;
  const serials = serialList(v.serials);

  return (
    <RecordForm
      form={form}
      onSubmit={() => {
        const { challan: _, number: __, kind: ___, ...rest } = v;
        form.submit({ ...rest, months: goodMonths ? n : 0 });
      }}
      label="Under warranty until"
      figure={until ? formatDay(until) : "Not set"}
      note={v.company || v.name || "No customer yet"}
      rows={[
        { label: "Certificate", value: v.number },
        goodMonths && { label: "Period", value: periodText(n) },
        v.productName && {
          label: repair ? "Equipment" : "Product",
          value: v.productName,
        },
        {
          label: "Serial numbers",
          value: serials.length || "None yet",
          strong: true,
        },
      ]}
      extra={
        serials.length
          ? null
          : "Without a serial number there's no certificate."
      }
      save={{ label: v.id ? "Save changes" : "Make certificate" }}
    >
      <FormSection
        title="Customer"
        description={
          repair
            ? "Pick a customer, or type a new one: they're matched by mobile number."
            : "As printed on this certificate."
        }
      >
        <CustomerFields form={form} pick={repair} />
      </FormSection>

      <FormSection
        title={repair ? "Equipment" : "Product"}
        description={
          v.challan ? `From delivery challan ${v.challan.number}.` : undefined
        }
      >
        <div className={two}>
          <TextField
            {...bind("productName")}
            label={repair ? "Equipment" : "Product"}
            wide
            maxLength={200}
            placeholder={repair ? "e.g. Digital multimeter" : undefined}
          />
          <TextField {...bind("brand")} label="Brand" maxLength={80} />
          <TextField {...bind("model")} label="Model" maxLength={120} />
          <AreaField
            {...bind("serials")}
            label="Serial number"
            hint={
              v.challan
                ? `On the challan: ${v.challan.serials.join(", ") || "none any more"}.`
                : "Required. One per line if there are more."
            }
            wide
            rows={Math.min(8, Math.max(2, serials.length + 1))}
            maxLength={8000}
          />
        </div>
      </FormSection>

      {repair ? (
        <FormSection title="Repair">
          <div className={two}>
            <TextField
              {...bind("serviceDate")}
              label="Repaired on"
              type="date"
              onText={(day) =>
                patch({
                  serviceDate: day,
                  // The warranty starts with the repair until it's set apart
                  ...(v.startDate === v.serviceDate ? { startDate: day } : {}),
                })
              }
            />
            <TextField
              {...bind("jobRef")}
              label="Job or service report number"
              hint="If you have one."
              maxLength={80}
            />
            <AreaField
              {...bind("workDone")}
              label="Work done"
              rows={4}
              maxLength={2000}
            />
            <AreaField
              {...bind("partsReplaced")}
              label="Parts replaced"
              hint="Leave empty if there were none."
              rows={4}
              maxLength={2000}
            />
          </div>
        </FormSection>
      ) : null}

      <FormSection
        title="Warranty"
        description={
          repair ? `${most} months at most for a repair.` : undefined
        }
      >
        <div className={two}>
          <TextField {...bind("startDate")} label="Starts on" type="date" />
          {repair ? (
            <SelectField
              {...bind("months")}
              label="Period"
              hint={until ? `Until ${formatDay(until)}.` : undefined}
            >
              {Array.from({ length: most }, (_, i) => String(i + 1)).map(
                (m) => (
                  <option key={m} value={m}>
                    {plural(Number(m), "month")}
                  </option>
                ),
              )}
            </SelectField>
          ) : (
            <TextField
              {...bind("months")}
              label="Period in months"
              error={
                form.errors.months ??
                (goodMonths ? undefined : `From 1 to ${most} months`)
              }
              hint={until ? `Until ${formatDay(until)}.` : undefined}
              inputMode="numeric"
              maxLength={3}
              onText={(text) => patch({ months: text.trim() })}
            />
          )}
          <AreaField
            {...bind("terms")}
            label="Terms on the certificate"
            hint="For this certificate only. The usual text is in Settings."
            wide
            rows={12}
            maxLength={5000}
          />
        </div>
      </FormSection>

      <FormSection title="Certificate">
        <div className={two}>
          <GivenField label="Number" value={v.number} />
          <TextField {...bind("issueDate")} label="Date" type="date" />
          <SelectField {...bind("signedById")} label="Signed by">
            <option value="">Nobody chosen</option>
            {signers.map((p) => (
              <option key={p.id} value={p.id}>
                {[p.name, p.designation].filter(Boolean).join(", ")}
              </option>
            ))}
          </SelectField>
        </div>
      </FormSection>
    </RecordForm>
  );
}

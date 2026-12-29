// src/components/admin/after-sales/repair-form.tsx
// Taking equipment in for repair: the customer once, then a block for each piece. Editing a
// job shows its one piece, with what was written at the later steps.
"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CustomerFields } from "@/components/admin/sales/customer-picker";
import { AreaField, TextField } from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { btn } from "@/components/admin/shared/styles";
import { saveRepair } from "@/lib/admin/after-sales/repair-actions";
import { dhakaToday, formatDay } from "@/lib/dates";
import {
  emptyRepairItem,
  MAX_REPAIR_ITEMS,
  type RepairFormValues,
  type RepairItemValues,
} from "@/lib/repairs/repairs";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";

const isDay = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
const two = "grid gap-4 sm:grid-cols-2";

type ItemText = Exclude<
  {
    [K in keyof RepairItemValues]: RepairItemValues[K] extends string
      ? K
      : never;
  }[keyof RepairItemValues],
  "key" | undefined
>;

export function RepairForm({ initial }: { initial: RepairFormValues }) {
  const form = useRecordForm(initial, saveRepair);
  const { id, v, patch, bind, errors } = form;

  const [added, setAdded] = useState(0);

  const patchItem = (key: string, p: Partial<RepairItemValues>) =>
    patch({ items: v.items.map((i) => (i.key === key ? { ...i, ...p } : i)) });

  /** Ties a box to one of the texts of a piece of equipment. */
  const itemBox = (item: RepairItemValues, i: number, key: ItemText) => ({
    id: id(`items.${i}.${key}`),
    error: errors[`items.${i}.${key}`],
    value: item[key],
    onText: (text: string) => patchItem(item.key, { [key]: text }),
  });
  const named = v.items.filter((i) => i.productName.trim());
  const noSerial = named.filter((i) => !i.serial.trim()).length;
  const later =
    v.findings !== null || v.workDone !== null || v.partsReplaced !== null;

  return (
    <RecordForm
      form={form}
      onSubmit={() => {
        const { number: _, together: __, items, ...rest } = v;
        form.submit({
          ...rest,
          items: items.map(({ key: _key, ...item }) => item),
        });
      }}
      label={v.id ? "Repair job" : "First job number"}
      figure={v.number}
      note={v.company || v.name || "No customer yet"}
      rows={[
        {
          label: "Received",
          value: isDay(v.receivedOn) ? formatDay(v.receivedOn) : "Not set",
        },
        isDay(v.promisedOn) && {
          label: "Promised for",
          value: formatDay(v.promisedOn),
        },
        ...named.map((i, n) => ({
          label: v.items.length > 1 ? `${n + 1}.` : "Equipment",
          value: i.productName,
        })),
      ]}
      extra={
        noSerial
          ? `${noSerial === 1 ? "One has" : `${noSerial} have`} no serial number. Without it there can be no repair warranty; you can add it later.`
          : null
      }
      save={{
        label: v.id
          ? "Save changes"
          : v.items.length > 1
            ? `Take in ${plural(v.items.length, "item")}`
            : "Take it in",
      }}
    >
      <FormSection
        title="Customer"
        description={
          v.together.length
            ? `The same for ${v.together.join(", ")}, received together.`
            : "Pick a customer, or type a new one: they're matched by mobile number."
        }
      >
        <CustomerFields form={form} pick />
      </FormSection>

      <FormSection title="Receiving">
        <div className={two}>
          <TextField
            {...bind("receivedOn")}
            label="Received on"
            type="date"
            max={dhakaToday()}
          />
          <TextField
            {...bind("promisedOn")}
            label="Promised for"
            hint="Leave empty if you haven't promised a day."
            type="date"
            min={v.receivedOn || undefined}
          />
          <TextField
            {...bind("broughtBy")}
            label="Brought by"
            hint="If someone else handed it over, or the courier's name."
            maxLength={120}
          />
        </div>
      </FormSection>

      {v.items.map((item, i) => {
        const box = (key: ItemText) => itemBox(item, i, key);
        return (
          <FormSection
            key={item.key}
            title={v.items.length > 1 ? `Equipment ${i + 1}` : "Equipment"}
            actions={
              v.items.length > 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    patch({ items: v.items.filter((x) => x !== item) })
                  }
                  className={btn}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Remove
                  <span className="sr-only"> equipment {i + 1}</span>
                </button>
              ) : null
            }
          >
            <div className={two}>
              <TextField
                {...box("productName")}
                label="What it is"
                wide
                maxLength={200}
                placeholder="e.g. Digital multimeter"
              />
              <TextField {...box("brand")} label="Brand" maxLength={80} />
              <TextField {...box("model")} label="Model" maxLength={120} />
              <TextField
                {...box("serial")}
                label="Serial number"
                hint="Needed for a repair warranty."
                maxLength={80}
              />
              <AreaField
                {...box("problem")}
                label="Problem, as the customer tells it"
                wide
                rows={3}
                maxLength={2000}
              />
              <AreaField
                {...box("accessories")}
                label="What came with it"
                rows={3}
                maxLength={2000}
                placeholder="One per line: test leads, case, charger…"
              />
              <AreaField
                {...box("condition")}
                label="Condition on arrival"
                rows={3}
                maxLength={1000}
                placeholder="Scratches, broken parts, missing screws…"
              />
            </div>
          </FormSection>
        );
      })}

      {v.id ? null : (
        <button
          type="button"
          disabled={v.items.length >= MAX_REPAIR_ITEMS}
          onClick={() => {
            setAdded(added + 1);
            patch({ items: [...v.items, emptyRepairItem(`new-${added}`)] });
          }}
          className={cn(btn, "h-11 w-full border-dashed")}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add another piece of equipment
        </button>
      )}

      {later ? (
        <FormSection
          title="Check and repair"
          description="Printed on the service report."
        >
          <div className="space-y-4">
            {v.findings === null ? null : (
              <AreaField
                {...bind("findings")}
                label="What we found"
                rows={4}
                maxLength={2000}
              />
            )}
            {v.workDone === null ? null : (
              <AreaField
                {...bind("workDone")}
                label={
                  v.partsReplaced === null
                    ? "Why it wasn't repaired"
                    : "Work done"
                }
                rows={4}
                maxLength={2000}
              />
            )}
            {v.partsReplaced === null ? null : (
              <AreaField
                {...bind("partsReplaced")}
                label="Parts replaced"
                rows={3}
                maxLength={2000}
              />
            )}
          </div>
        </FormSection>
      ) : null}
    </RecordForm>
  );
}

// src/components/admin/sales/customer-picker.tsx
// Picking a customer on file, and the boxes with who they are, for every form that is about one.
"use client";

import { UserRound } from "lucide-react";
import { type ReactNode, useState } from "react";
import { AreaField, TextField } from "@/components/admin/shared/forms/fields";
import {
  PickedRow,
  SearchPicker,
} from "@/components/admin/shared/forms/search-picker";
import { searchCustomersForQuote } from "@/lib/admin/sales/quotation-actions";
import type { QuoteCustomerHit } from "@/lib/quotations/form";

export function CustomerPicker({
  picked,
  onPick,
  onClear,
  footer = "New customer? Type their details below. Saving adds them, matched by mobile number.",
}: {
  picked: { id: string; label: string } | null;
  onPick: (c: QuoteCustomerHit) => void;
  onClear: () => void;
  /** The line under the results. */
  footer?: string;
}) {
  const [changing, setChanging] = useState(false);
  if (picked && !changing)
    return (
      <PickedRow
        icon={UserRound}
        href={`/admin/customers/${picked.id}`}
        label={picked.label}
        note="Customer on file"
        onChange={() => setChanging(true)}
        onClear={onClear}
      />
    );
  return (
    <SearchPicker
      search={searchCustomersForQuote}
      title={(c) => c.label}
      detail={(c) =>
        [c.company ? c.name : null, c.phone, c.email]
          .filter(Boolean)
          .join(" · ")
      }
      initials
      onPick={(c) => {
        setChanging(false);
        onPick(c);
      }}
      onLeave={() => setChanging(false)}
      placeholder="Select a customer: company, name, mobile, email or BIN"
      recent="Recent customers"
      footer={footer}
      autoFocus={changing}
    />
  );
}

type Bound = {
  id: string;
  error?: string;
  value: string;
  onText: (text: string) => void;
};

/** Company, contact person, mobile and address; with `pick`, choosing someone on file first. */
export function CustomerFields({
  form,
  pick,
}: {
  form: {
    v: { customerId: string | null; name: string; company: string };
    bind: (key: "company" | "name" | "phone" | "address") => Bound;
    patch: (p: {
      customerId: string | null;
      name: string;
      company: string;
      phone: string;
      address: string;
    }) => void;
  };
  pick: boolean;
}): ReactNode {
  const { v, bind, patch } = form;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {pick ? (
        <div className="sm:col-span-2">
          <CustomerPicker
            picked={
              v.customerId
                ? { id: v.customerId, label: v.company || v.name }
                : null
            }
            onPick={(c) =>
              patch({
                customerId: c.id,
                name: c.name,
                company: c.company,
                phone: c.phone,
                address: c.address,
              })
            }
            onClear={() =>
              patch({
                customerId: null,
                name: "",
                company: "",
                phone: "",
                address: "",
              })
            }
          />
        </div>
      ) : null}
      <TextField {...bind("company")} label="Company" maxLength={160} />
      <TextField {...bind("name")} label="Contact person" maxLength={120} />
      <TextField {...bind("phone")} label="Mobile" type="tel" maxLength={25} />
      <AreaField
        {...bind("address")}
        label="Address"
        rows={2}
        maxLength={600}
      />
    </div>
  );
}

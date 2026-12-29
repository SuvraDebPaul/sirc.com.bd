// src/components/admin/after-sales/warranty-panel.tsx
// The warranty certificates that go with a delivery challan: made ones, and the serial numbers
// still without one.

import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { Pill } from "@/components/admin/shared/page/badges";
import { PdfButtons } from "@/components/admin/shared/page/document-buttons";
import { Panel } from "@/components/admin/shared/page/panel";
import type { DeliveryWarranties } from "@/lib/admin/after-sales/warranties";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/todo/todo";
import { warrantyState } from "@/lib/warranty/warranty";
import { MakeWarranties } from "./warranty-tools";

export function WarrantyPanel({
  deliveryId,
  w,
  today,
}: {
  deliveryId: string;
  w: DeliveryWarranties;
  today: string;
}) {
  const waiting = w.open ? w.lines.filter((l) => l.serials.length) : [];
  const units = waiting.reduce((n, l) => n + l.serials.length, 0);
  // Some lines never have a serial number: said once, quietly
  const without = w.open
    ? w.lines.filter((l) => l.serials.length + l.covered < l.quantity)
    : [];
  const valid = w.certificates.filter((c) => !c.voided);
  if (!w.open && !w.certificates.length) return null;
  return (
    <Panel
      id="warranty"
      title="Warranty certificates"
      description={
        units
          ? `${plural(units, "serial number")} without a certificate.`
          : valid.length
            ? "They go with the challan."
            : w.open
              ? "Made for products with a serial number."
              : "This challan is cancelled."
      }
      actions={
        waiting.length ? (
          <MakeWarranties
            // Starts again from the new list after some were made
            key={waiting.map((l) => l.serials.join()).join("|")}
            deliveryId={deliveryId}
            lines={waiting}
            startDate={w.startDate}
          />
        ) : null
      }
      bodyClassName="p-2"
    >
      {w.certificates.length ? (
        <DocRows>
          {w.certificates.map((c) => {
            const state = warrantyState(c, today);
            return (
              <DocRow
                key={c.id}
                href={`/admin/warranties/${c.id}`}
                title={c.number}
                note={
                  <>
                    {c.productName} · {c.serials.join(", ")} · until{" "}
                    {formatDay(c.endDate)}
                    {c.gone.length ? (
                      <span className="block font-medium text-red-700">
                        {c.gone.join(", ")} {c.gone.length === 1 ? "is" : "are"}{" "}
                        no longer on the challan. Correct the certificate, or
                        void it.
                      </span>
                    ) : null}
                  </>
                }
              >
                <Pill tone={state.tone}>{state.label}</Pill>
              </DocRow>
            );
          })}
        </DocRows>
      ) : null}
      {valid.length ? (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <PdfButtons
            href={`/admin/deliveries/${deliveryId}/warranties`}
            what={valid.length > 1 ? "Certificates" : "Certificate"}
          />
          {valid.length > 1 ? (
            <span className="text-[13px] text-muted-foreground">
              All {valid.length} in one file
            </span>
          ) : null}
        </div>
      ) : null}
      {without.length ? (
        <p className="px-3 py-2 text-[13px] text-muted-foreground">
          No serial number, so no certificate:{" "}
          {without
            .map((l) => {
              const n = l.quantity - l.serials.length - l.covered;
              return n < l.quantity
                ? `${l.name} (${n} of ${l.quantity})`
                : l.name;
            })
            .join(", ")}
          .
        </p>
      ) : null}
    </Panel>
  );
}

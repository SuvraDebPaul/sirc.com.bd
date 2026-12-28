// src/components/quotations/delivery-sheet.tsx
// The delivery challan on its admin page, laid out like the PDF: no prices. Server component.
import { formatDateTime } from "@/lib/admin/format";
import type { DeliveryDoc } from "@/lib/deliveries/document";
import { formatDay } from "@/lib/quotations/dates";
import { qtyShort } from "@/lib/quotations/text";
import {
  MetaStrip,
  Parties,
  PoStrip,
  SheetFrame,
  SheetSection,
  SignBlock,
  sheetHead,
} from "./sheet-parts";

export function DeliverySheet({
  d,
  className,
}: {
  d: DeliveryDoc;
  className?: string;
}) {
  const by = d.preparedBy;
  return (
    <SheetFrame
      kind="Delivery Challan"
      number={d.number}
      seller={d.seller}
      className={className}
    >
      <MetaStrip
        cells={[
          ["Challan date", formatDay(d.date)],
          ["Challan number", d.number],
          ["Sales order", d.orderNumber],
          ["Quotation number", d.quotation?.number ?? null],
        ]}
      />
      <Parties
        label="Deliver To"
        to={d.shipTo}
        contactName={d.shipTo.company ? d.shipTo.name : null}
        signer={by}
        seller={d.seller}
      />
      <PoStrip po={d.po} />
      <table className="mt-6 w-full text-left">
        <thead className={sheetHead}>
          <tr>
            <th scope="col" className="w-10">
              #
            </th>
            <th scope="col">Item &amp; description</th>
            <th scope="col" className="text-right">
              Quantity
            </th>
          </tr>
        </thead>
        <tbody className="divide-y border-b">
          {d.items.map((item, i) => (
            <tr key={item.id} className="align-top">
              <td className="px-3 py-3 text-muted-foreground tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </td>
              <td className="px-3 py-3">
                <p className="font-semibold">{item.name}</p>
                {item.model || item.brand ? (
                  <p className="text-xs font-semibold">
                    {[
                      item.model && `Model No: ${item.model}`,
                      item.brand && `Brand: ${item.brand}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
                <p className="mt-0.5 text-xs break-words">
                  <span className="font-semibold">
                    Serial No{item.serials.length > 1 ? "s" : ""}:
                  </span>{" "}
                  {item.serials.length ? (
                    item.serials.join(", ")
                  ) : (
                    <span className="text-amber-700">
                      not entered (prints a blank line)
                    </span>
                  )}
                </p>
                {item.repairs.length ? (
                  <p className="text-xs">
                    <span className="font-semibold">Repair Job:</span>{" "}
                    {item.repairs.map((r) => r.number).join(", ")}
                  </p>
                ) : null}
                {item.includes.length ? (
                  <div className="mt-1.5 text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">Includes</p>
                    <ul className="list-disc pl-4">
                      {item.includes.map((line, n) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
                        <li key={n}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </td>
              <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                {qtyShort(item.quantity)} {item.unit}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td
              colSpan={2}
              className="px-3 py-2.5 text-right text-[11px] font-semibold tracking-wider text-primary uppercase"
            >
              Total quantity
            </td>
            <td className="px-3 py-2.5 text-right text-base font-semibold tabular-nums">
              {qtyShort(d.units)}
            </td>
          </tr>
        </tfoot>
      </table>

      {d.accessories.length ? (
        <section className="mt-5 rounded-md border-l-[3px] border-[#f0a32f] bg-amber-50 px-4 py-3 dark:bg-amber-500/10">
          <h2 className="text-[11px] font-semibold tracking-wider text-primary uppercase">
            Extra Accessories
          </h2>
          <ul className="mt-1 list-disc pl-4 @xl:columns-2">
            {d.accessories.map((a, n) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              <li key={n}>{a}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {d.notes ? (
        <SheetSection title="Notes">
          <p className="whitespace-pre-line">{d.notes}</p>
        </SheetSection>
      ) : null}
      {d.deliveryNote ? (
        <p className="mt-6 text-muted-foreground">{d.deliveryNote}</p>
      ) : null}

      <div className="mt-6 grid gap-6 @xl:grid-cols-2 @xl:[&>*:last-child]:justify-self-end">
        <SignBlock
          signer={by}
          name={`For ${d.seller.name}`}
          lines={[by?.name, by?.designation]}
        />
        <SignBlock
          name="Received by"
          lines={
            d.receivedBy
              ? [
                  d.receivedBy,
                  d.deliveredAt ? formatDateTime(d.deliveredAt) : null,
                ]
              : ["Name, signature & seal"]
          }
        />
      </div>
    </SheetFrame>
  );
}

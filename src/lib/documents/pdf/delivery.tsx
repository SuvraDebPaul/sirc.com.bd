// src/lib/documents/pdf/delivery.tsx
// The PDF of a delivery challan.
import "server-only";
import { renderToBuffer, Text, View } from "@react-pdf/renderer";
import { formatDay } from "@/lib/dates";
import type { DeliveryDoc } from "@/lib/deliveries/document";
import { qtyShort } from "@/lib/documents/text";
import {
  DocFrame,
  MetaStrip,
  ModelBrand,
  Parties,
  PoStrip,
  SignBlock,
} from "./parts";
import type { QuotationPdfStyle } from "./priced";
import { BRAND, INK, s } from "./styles";

/**
 * What left with this delivery, without prices: every item with its serial numbers (a
 * blank to write in when missing) and what it includes, then any extra accessories.
 */
function DeliveryPdf({
  d,
  style,
}: {
  d: DeliveryDoc;
  style: QuotationPdfStyle;
}) {
  const by = d.preparedBy;
  return (
    <DocFrame
      kind="Delivery Challan"
      number={d.number}
      subject={`Delivery to ${d.shipTo.company || d.shipTo.name}`}
      seller={d.seller}
      pad={d.pad}
      letterhead={d.letterhead}
      style={style}
    >
      <MetaStrip
        cells={[
          ["Challan Date", formatDay(d.date)],
          ["Challan Number", d.number],
          ...(d.orderNumber
            ? [["Sales Order", d.orderNumber] as [string, string]]
            : []),
          ...(d.quotation
            ? [["Quotation Number", d.quotation.number] as [string, string]]
            : []),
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

      <View style={s.table}>
        <View style={s.tHead} fixed>
          <Text style={[s.th, s.cNo]}>#</Text>
          <Text style={[s.th, s.cDesc]}>Item &amp; description</Text>
          <Text style={[s.th, s.cCount]}>Quantity</Text>
        </View>
        {d.items.map((item, i) => (
          <View
            key={item.id}
            style={[s.tRow, { paddingVertical: 7 }]}
            wrap={item.serials.length + item.includes.length * 6 > 60}
            minPresenceAhead={i === d.items.length - 1 ? 30 : 0}
          >
            <Text style={[s.cNo, s.quiet]}>
              {String(i + 1).padStart(2, "0")}
            </Text>
            <View style={s.cDesc}>
              <Text style={s.itemName}>{item.name}</Text>
              <View style={s.itemDetails}>
                <ModelBrand item={item} inline />
                <Text style={{ marginTop: 2, color: INK }}>
                  <Text style={s.bold}>
                    Serial No{item.serials.length > 1 ? "s" : ""}:{" "}
                  </Text>
                  {item.serials.length
                    ? item.serials.join(", ")
                    : "_____________________________"}
                </Text>
                {item.repairs.length ? (
                  <Text style={{ color: INK }}>
                    <Text style={s.bold}>Repair Job: </Text>
                    {item.repairs.map((r) => r.number).join(", ")}
                  </Text>
                ) : null}
                {item.includes.length ? (
                  <>
                    <Text style={s.detailHead}>Includes</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                      {item.includes.map((line, n) => (
                        <Text
                          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
                          key={n}
                          // Longer lists go in two columns, to keep the signatures on the page
                          style={{
                            width: item.includes.length > 3 ? "50%" : "100%",
                            paddingRight: 8,
                          }}
                        >
                          • {line}
                        </Text>
                      ))}
                    </View>
                  </>
                ) : null}
              </View>
            </View>
            <Text style={[s.cCount, s.bold]}>
              {[qtyShort(item.quantity), item.unit].filter(Boolean).join(" ")}
            </Text>
          </View>
        ))}
        <View style={s.countRow} wrap={false}>
          <Text style={s.quiet}>
            {d.items.length} item{d.items.length === 1 ? "" : "s"}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={[s.grandLabel, { color: BRAND, marginRight: 14 }]}>
              TOTAL QUANTITY
            </Text>
            <Text style={[s.bold, { fontSize: 11 }]}>{qtyShort(d.units)}</Text>
          </View>
        </View>
      </View>

      {d.accessories.length ? (
        <View style={[s.attn, { marginTop: 10 }]} wrap={false}>
          <View style={s.attnCell}>
            <Text style={[s.label, { color: BRAND }]}>Extra Accessories</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {d.accessories.map((a, n) => (
                <Text
                  // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
                  key={n}
                  style={{ width: "50%", paddingRight: 10 }}
                >
                  • {a}
                </Text>
              ))}
            </View>
          </View>
        </View>
      ) : null}

      {d.notes ? (
        <View style={s.section}>
          <Text style={s.label}>Notes</Text>
          <Text style={s.body}>{d.notes}</Text>
        </View>
      ) : null}

      <View wrap={false}>
        {d.deliveryNote ? (
          <Text style={[s.body, { marginTop: 16 }]}>{d.deliveryNote}</Text>
        ) : null}
        <View style={[s.signRow, { marginTop: 14 }]}>
          <SignBlock
            width={200}
            image={by?.signatureUrl}
            name={`For ${d.seller.name}`}
            lines={[by?.name, by?.designation]}
          />
          <SignBlock
            width={200}
            name="Received by"
            lines={["Name, signature & seal", "Date:"]}
          />
        </View>
      </View>
    </DocFrame>
  );
}

export function renderDeliveryPdf(
  d: DeliveryDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<DeliveryPdf d={d} style={style} />);
}

// src/lib/documents/pdf/purchase.tsx
// The PDF of our purchase order to a supplier.
import "server-only";
import { renderToBuffer, Text, View } from "@react-pdf/renderer";
import { formatDay } from "@/lib/dates";
import { qtyShort, splitLines } from "@/lib/documents/text";
import type { PurchaseDoc } from "@/lib/purchases/document";
import { formatPercent, money2 } from "@/lib/quotations/totals";
import {
  addressLines,
  DocFrame,
  MetaStrip,
  ModelBrand,
  Parties,
  SignBlock,
  TotalLine,
} from "./parts";
import type { QuotationPdfStyle } from "./priced";
import { BRAND, s } from "./styles";

/** Our order to a supplier, priced in their currency. */
function PurchasePdf({
  p,
  style,
}: {
  p: PurchaseDoc;
  style: QuotationPdfStyle;
}) {
  const priced = p.total > 0;
  const quick = (
    [
      ["Shipping", p.shipping],
      ["Payment", p.paymentTerms],
      ["Expected by", p.expectedDate ? formatDay(p.expectedDate) : null],
    ] as [string, string | null][]
  ).filter(([, v]) => v);
  return (
    <DocFrame
      kind="Purchase Order"
      number={p.number}
      subject={`Purchase order to ${p.supplier.name}`}
      seller={p.seller}
      pad={p.pad}
      letterhead={p.letterhead}
      style={style}
    >
      <MetaStrip
        cells={[
          ["Order Date", formatDay(p.orderDate)],
          ["Order Number", p.number],
          ["Currency", p.currency],
          ...(p.reference
            ? [["Your Reference", p.reference] as [string, string]]
            : []),
        ]}
      />
      <Parties
        label="Supplier"
        to={{
          name: p.supplier.name,
          company: null,
          address: p.supplier.address,
        }}
        contactName={p.attention ? `Attention: ${p.attention}` : null}
        signer={p.signer}
        seller={p.seller}
      />

      <View style={s.table}>
        <View style={s.tHead} fixed>
          <Text style={[s.th, s.cNo]}>#</Text>
          <Text style={[s.th, s.cDesc]}>Item &amp; description</Text>
          <Text style={[s.th, s.cQty]}>Qty</Text>
          {priced ? (
            <>
              <Text style={[s.th, s.cUnit]}>Unit price</Text>
              <Text style={[s.th, s.cAmt]}>Amount</Text>
            </>
          ) : null}
        </View>
        {p.items.map((item, i) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            key={i}
            style={s.tRow}
            wrap={splitLines(item.details).length > 16}
          >
            <Text style={[s.cNo, s.quiet]}>
              {String(i + 1).padStart(2, "0")}
            </Text>
            <View style={s.cDesc}>
              <Text style={s.itemName}>{item.name}</Text>
              <View style={s.itemDetails}>
                <ModelBrand item={item} />
                {item.details ? (
                  <Text style={{ marginTop: 2 }}>{item.details}</Text>
                ) : null}
              </View>
            </View>
            <View style={s.cQty}>
              <Text>{qtyShort(item.quantity)}</Text>
              {item.unit ? <Text style={s.unit}>{item.unit}</Text> : null}
            </View>
            {priced ? (
              <>
                <Text style={s.cUnit}>{money2(item.unitPrice)}</Text>
                <Text style={[s.cAmt, s.bold]}>{money2(item.lineTotal)}</Text>
              </>
            ) : null}
          </View>
        ))}
      </View>

      <View style={s.summary} wrap={false}>
        <View style={s.words}>
          <Text style={[s.label, { color: BRAND }]}>Deliver To</Text>
          {addressLines(p.deliverTo).map((line, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            <Text key={i} style={i ? s.quiet : s.bold}>
              {line}
            </Text>
          ))}
        </View>
        {priced ? (
          <View style={s.totals}>
            <TotalLine label="Subtotal" value={money2(p.subtotal)} />
            {p.discount ? (
              <TotalLine label="Discount" value={`-${money2(p.discount)}`} />
            ) : null}
            {p.freight ? (
              <TotalLine label="Freight / delivery" value={money2(p.freight)} />
            ) : null}
            {p.vatAmount ? (
              <TotalLine
                label={`VAT (${formatPercent(p.vatPercent)}%)`}
                value={money2(p.vatAmount)}
              />
            ) : null}
            {p.adjustment ? (
              <TotalLine
                label="Adjustment"
                value={`${p.adjustment < 0 ? "-" : ""}${money2(Math.abs(p.adjustment))}`}
              />
            ) : null}
            <View style={s.grand}>
              <Text style={s.grandLabel}>TOTAL</Text>
              <Text style={s.grandValue}>
                {p.currency} {money2(p.total)}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {quick.length ? (
        <View style={s.quick} wrap={false}>
          {quick.map(([label, value], i) => (
            <View
              key={label}
              style={[
                s.quickCell,
                i > 0 ? { ...s.metaRule, paddingLeft: 12 } : {},
              ]}
            >
              <Text style={s.label}>{label}</Text>
              <Text>{value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Side by side and kept together, so a signature never lands alone on a new page */}
      <View
        style={{ marginTop: 6, flexDirection: "row", gap: 24 }}
        wrap={(p.notes?.length ?? 0) > 1200}
      >
        <View style={{ flex: 1 }}>
          {p.notes ? (
            <>
              <Text style={s.label}>Notes</Text>
              <Text style={s.body}>{p.notes}</Text>
            </>
          ) : null}
        </View>
        <View style={{ width: 190 }} wrap={false}>
          <SignBlock
            lead={`For ${p.seller.name},`}
            image={p.signer?.signatureUrl}
            name={p.signer?.name ?? "Purchase department"}
            room={18}
            lines={[p.signer?.designation, "Authorised signature"]}
          />
        </View>
      </View>
    </DocFrame>
  );
}

export function renderPurchasePdf(
  p: PurchaseDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<PurchasePdf p={p} style={style} />);
}

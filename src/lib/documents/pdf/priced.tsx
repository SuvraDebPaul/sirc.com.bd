// src/lib/documents/pdf/priced.tsx
// The PDF of a quotation, an invoice and a credit note: the same layout with other words.
import "server-only";
import { Image, renderToBuffer, Text, View } from "@react-pdf/renderer";
import { formatDay } from "@/lib/dates";
import type { PoRef } from "@/lib/documents/customer-po";
import { addressee, DEFAULT_ORIGIN, qtyShort } from "@/lib/documents/text";
import type { QuotationDoc } from "@/lib/quotations/document";
import { pdfThumbUrl } from "@/lib/quotations/form";
import {
  formatPercent,
  money2,
  quotationTotals,
  takaInWords,
} from "@/lib/quotations/totals";
import {
  DocFrame,
  ItemDetails,
  lineCount,
  MetaStrip,
  Parties,
  PoStrip,
  SignBlock,
  TermsText,
  TotalLine,
} from "./parts";
import { BRAND, s } from "./styles";

export type QuotationPdfStyle = "letterhead" | "pad";

/** What the PDF prints. Quotations and invoices both map onto it. */
export type PrintDoc = Pick<
  QuotationDoc,
  | "number"
  | "to"
  | "attention"
  | "subject"
  | "items"
  | "subtotal"
  | "discount"
  | "discountPercent"
  | "deliveryFee"
  | "adjustment"
  | "adjustmentLabel"
  | "vatPercent"
  | "vatAmount"
  | "aitPercent"
  | "aitAmount"
  | "total"
  | "notes"
  | "terms"
  | "signer"
  | "closing"
  | "pad"
  | "seller"
> & {
  kind: "Quotation" | "Invoice" | "Credit Note";
  /** "Quotation For", "Bill To". */
  forLabel: string;
  /** Label/value rows beside the customer (dates, reference…). */
  dates: [string, string][];
  /** Short terms under the notes (delivery, warranty, payment); empty ones are skipped. */
  quick: [string, string | null][];
  /** Invoices: payments applied so far; adds "Payment Made" and "Balance Due". */
  paid?: number;
  /** Invoices: taken off by credit notes. */
  credited?: number;
  /** Uploaded letterhead artwork (full page); else the built-in drawing. */
  letterhead?: string | null;
  /** Invoices: the customer's purchase order. */
  po?: PoRef | null;
};

function PricedPdf({ q, style }: { q: PrintDoc; style: QuotationPdfStyle }) {
  const itemCount = q.items.reduce((n, i) => n + i.quantity, 0);
  const { taxBase } = quotationTotals(q.items, {
    discount: q.discount,
    deliveryFee: 0,
    vatPercent: 0,
    aitPercent: 0,
  });
  const credit = q.kind === "Credit Note";
  const taxNote =
    !credit && taxBase !== q.subtotal - q.discount
      ? ` on ${money2(taxBase)}`
      : "";
  const taxed = q.vatAmount > 0 || q.aitAmount > 0;
  const adjusted = q.discount > 0 || q.deliveryFee > 0;
  const beforeTax = q.subtotal - q.discount + q.deliveryFee;
  const quickTerms = q.quick.filter(([, v]) => v);
  const seller = q.seller;
  const signer = q.signer;
  const { attentionName, attentionRole, contactName } = addressee(
    q.to,
    q.attention,
  );

  return (
    <DocFrame
      kind={q.kind}
      number={q.number}
      subject={q.subject ?? `${q.kind} for ${q.to.company || q.to.name}`}
      seller={seller}
      pad={q.pad}
      letterhead={q.letterhead}
      style={style}
    >
      <MetaStrip cells={q.dates} />
      <Parties
        label={q.forLabel}
        to={q.to}
        contactName={contactName}
        signer={signer}
        seller={seller}
        licence={q.kind !== "Quotation"}
      />

      {/* Kind Attention and the subject, set apart */}
      {q.attention || q.subject ? (
        <View style={s.attn} wrap={false}>
          {q.attention ? (
            <View style={q.subject ? s.attnSide : s.attnCell}>
              <Text style={[s.label, { color: BRAND }]}>Kind Attention</Text>
              <Text style={s.attnName}>{attentionName}</Text>
              {attentionRole ? (
                <Text style={s.quiet}>{attentionRole}</Text>
              ) : null}
            </View>
          ) : null}
          {q.subject ? (
            <View style={[s.attnCell, q.attention ? s.attnRule : {}]}>
              <Text style={s.label}>{credit ? "Reason" : "Subject"}</Text>
              <Text style={s.subjectText}>{q.subject}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <PoStrip po={q.po} />

      {/* Lines; the header repeats on every page the table runs onto */}
      <View style={s.table}>
        <View style={s.tHead} fixed>
          <Text style={[s.th, s.cNo]}>#</Text>
          <Text style={[s.th, s.cDesc]}>Item &amp; description</Text>
          <Text style={[s.th, s.cOrigin]}>Country of{"\n"}origin</Text>
          <Text style={[s.th, s.cQty]}>Qty</Text>
          <Text style={[s.th, s.cUnit]}>Unit price</Text>
          <Text style={[s.th, s.cAmt]}>Amount</Text>
        </View>
        {q.items.map((item, i) => {
          const photo = pdfThumbUrl(item.imageUrl);
          return (
            <View
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              key={i}
              style={s.tRow}
              wrap={lineCount(item) > 16}
              minPresenceAhead={60}
            >
              <Text style={[s.cNo, s.quiet]}>
                {String(i + 1).padStart(2, "0")}
              </Text>
              {/* The photo sits in the left padding, so text keeps its indent on the next page */}
              <View
                style={[
                  s.cDesc,
                  photo ? { paddingLeft: 50, minHeight: 40 } : {},
                ]}
              >
                {photo ? <Image src={photo} style={s.thumb} /> : null}
                <Text style={s.itemName}>{item.name}</Text>
                <ItemDetails item={item} />
              </View>
              <Text style={s.cOrigin}>
                {item.origin?.trim() || DEFAULT_ORIGIN}
              </Text>
              <View style={s.cQty}>
                <Text>{item.quantity ? qtyShort(item.quantity) : "-"}</Text>
                {item.unit && item.quantity ? (
                  <Text style={s.unit}>{item.unit}</Text>
                ) : null}
              </View>
              <Text style={s.cUnit}>
                {item.quantity ? money2(item.unitPrice) : "-"}
              </Text>
              <Text style={[s.cAmt, s.bold]}>{money2(item.lineTotal)}</Text>
            </View>
          );
        })}
      </View>

      {/* Amount in words and totals */}
      <View style={s.summary} wrap={false}>
        <View style={s.words}>
          <Text style={s.label}>Amount in words</Text>
          <Text style={s.wordsText}>{takaInWords(q.total)}</Text>
          <Text style={[s.quiet, { marginTop: 8, fontSize: 8 }]}>
            {q.items.length} item{q.items.length === 1 ? "" : "s"} ·{" "}
            {qtyShort(itemCount)} unit{itemCount === 1 ? "" : "s"} · prices in
            BDT
          </Text>
        </View>
        <View style={s.totals}>
          <TotalLine label="Subtotal" value={money2(q.subtotal)} />
          {q.discount > 0 ? (
            <TotalLine
              label={`Discount${q.discountPercent ? ` (${formatPercent(q.discountPercent)}%)` : ""}`}
              value={`-${money2(q.discount)}`}
            />
          ) : null}
          {q.deliveryFee > 0 ? (
            <TotalLine label="Delivery" value={money2(q.deliveryFee)} />
          ) : null}
          {taxed && adjusted ? (
            <TotalLine label="Total before tax" value={money2(beforeTax)} />
          ) : null}
          {q.vatPercent > 0 ? (
            <TotalLine
              label={`VAT (${formatPercent(q.vatPercent)}%${taxNote})`}
              value={money2(q.vatAmount)}
            />
          ) : null}
          {q.aitPercent > 0 ? (
            <TotalLine
              label={`AIT (${formatPercent(q.aitPercent)}%${taxNote})`}
              value={money2(q.aitAmount)}
            />
          ) : null}
          {q.adjustment ? (
            <TotalLine
              label={q.adjustmentLabel || "Adjustment"}
              value={`${q.adjustment < 0 ? "-" : ""}${money2(Math.abs(q.adjustment))}`}
            />
          ) : null}
          <View style={s.grand}>
            <Text style={s.grandLabel}>
              {credit ? "TOTAL CREDIT" : "GRAND TOTAL"}
            </Text>
            <Text style={s.grandValue}>BDT {money2(q.total)}</Text>
          </View>
          {q.paid !== undefined ? (
            <>
              <View style={{ marginTop: 4 }}>
                {q.credited ? (
                  <TotalLine
                    label="Credit notes"
                    value={`-${money2(q.credited)}`}
                  />
                ) : null}
                <TotalLine label="Payment made" value={money2(q.paid)} />
              </View>
              <View style={s.due}>
                <Text style={s.grandLabel}>BALANCE DUE</Text>
                <Text style={s.grandValue}>
                  BDT{" "}
                  {money2(Math.max(0, q.total - (q.credited ?? 0) - q.paid))}
                </Text>
              </View>
            </>
          ) : null}
        </View>
      </View>

      {quickTerms.length ? (
        <View style={s.quick} wrap={false}>
          {quickTerms.map(([label, value], i) => (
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

      {q.notes ? (
        <View style={s.section}>
          <Text style={s.label}>Notes</Text>
          <Text style={s.body}>{q.notes}</Text>
        </View>
      ) : null}

      {q.terms ? (
        <View style={s.section}>
          <Text style={s.label} minPresenceAhead={40}>
            Terms &amp; conditions
          </Text>
          <View style={s.terms}>
            <TermsText text={q.terms} />
          </View>
        </View>
      ) : null}

      {/* Sign-off */}
      {q.closing ? (
        <Text style={[s.body, { marginTop: 22 }]}>{q.closing}</Text>
      ) : null}
      <View style={{ marginTop: q.closing ? 12 : 26 }} wrap={false}>
        <SignBlock
          lead={
            q.kind === "Quotation"
              ? "With best regards,"
              : `For ${seller.name},`
          }
          image={signer?.signatureUrl}
          name={signer?.name ?? "Sales team"}
          room={q.kind === "Quotation" ? 18 : 30}
          lines={[
            signer?.designation,
            q.kind === "Quotation" ? seller.name : "Authorised signature",
          ]}
        />
      </View>
    </DocFrame>
  );
}

/** Any priced document (quotation, invoice) as a PDF. */
export function renderDocumentPdf(
  d: PrintDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<PricedPdf q={d} style={style} />);
}

/** The quotation in the shared document layout (PDF and on-screen sheet). */
export const quotationPrintDoc = (q: QuotationDoc): PrintDoc => ({
  ...q,
  kind: "Quotation",
  forLabel: "Quotation For",
  dates: [
    ["Quotation Date :", formatDay(q.quoteDate)],
    ["Valid Until :", formatDay(q.validUntil)],
    ["Quotation Number :", q.number],
    // The customer's own number, else the lead it answers
    ...(q.reference || q.requestRef
      ? [
          ["Customer Reference :", (q.reference || q.requestRef) as string] as [
            string,
            string,
          ],
        ]
      : []),
  ],
  quick: [
    ["Delivery", q.deliveryTime],
    ["Warranty", q.warranty],
    ["Payment", q.paymentTerms],
  ],
});

export function renderQuotationPdf(
  q: QuotationDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderDocumentPdf(quotationPrintDoc(q), style);
}

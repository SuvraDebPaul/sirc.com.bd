// src/lib/quotations/pdf.tsx
// The quotation as an A4 PDF, laid out like SIRC's Zoho Books quotations. Two styles:
//   "letterhead": logo, maroon side bar, footer stripes and a faded logo watermark;
//   "pad": no branding, with blank space top and bottom (set in Settings) for printing
//          on paper that already has the letterhead printed on it.
// Built with @react-pdf/renderer on the server. The PDF's built-in Helvetica has no ৳
// sign, so amounts read "BDT 153,500.00" as on the printed quotations.
import "server-only";
import {
  Document,
  Font,
  Image,
  Page,
  Path,
  Polygon,
  Rect,
  renderToBuffer,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import type { DeliveryDoc } from "../deliveries/document";
import type { ReceiptDoc } from "../payments/document";
import { formatDay } from "./dates";
import type { QuotationDoc } from "./document";
import { pdfThumbUrl } from "./form";
import { LOGO_PNG_BASE64 } from "./logo";
import { formatPercent, money2, quotationTotals, takaInWords } from "./totals";
import { WATERMARK_PNG_BASE64, WATERMARK_RATIO } from "./watermark";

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
  kind: "Quotation" | "Invoice";
  /** "Quotation For", "Bill To". */
  forLabel: string;
  /** Label/value rows beside the customer (dates, reference…). */
  dates: [string, string][];
  /** Short terms under the notes (delivery, warranty, payment); empty ones are skipped. */
  quick: [string, string | null][];
  /** Invoices: payments applied so far; adds "Payment Made" and "Balance Due". */
  paid?: number;
  /** Uploaded letterhead artwork (full page); else the built-in drawing. */
  letterhead?: string | null;
};

const BRAND = "#962926";
const ACCENT = "#f0a32f";
const INK = "#222222";
const MUTED = "#555555";
const HEAD = "#3c3c3c";
const RULE = "#c9c9c9";
const SOFT = "#f2f2f2";

// Never break words with hyphens ("Hun-dred"): wrap whole words only
Font.registerHyphenationCallback((word) => [word]);

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MM = 2.8346;

const s = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: INK,
    lineHeight: 1.35,
  },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: MUTED },
  // Top
  head: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  sellerName: { fontFamily: "Helvetica-Bold", fontSize: 15, marginBottom: 3 },
  titleBox: { width: 220, alignItems: "flex-end" },
  title: { fontSize: 28, letterSpacing: 1, lineHeight: 1.1 },
  number: { fontFamily: "Helvetica-Bold", marginTop: 4 },
  // Customer + dates
  forRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 22,
  },
  forLabel: { color: MUTED, marginBottom: 2 },
  forName: { fontFamily: "Helvetica-Bold", fontSize: 12.5, marginBottom: 2 },
  dates: { width: 200 },
  dateRow: { flexDirection: "row", marginTop: 5 },
  dateLabel: { flex: 1, textAlign: "right", color: MUTED, paddingRight: 10 },
  dateValue: { width: 78, textAlign: "right" },
  // Subject / attention
  subject: { marginTop: 16 },
  attention: { marginTop: 12 },
  // Table
  table: { marginTop: 14 },
  tHead: {
    flexDirection: "row",
    backgroundColor: HEAD,
    color: "#ffffff",
    paddingVertical: 6,
  },
  tRow: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: RULE,
    paddingVertical: 7,
  },
  cNo: { width: 24, paddingLeft: 8 },
  cDesc: { flex: 1, paddingHorizontal: 8 },
  cQty: { width: 48, textAlign: "right" },
  cUnit: { width: 76, textAlign: "right" },
  cAmt: { width: 82, textAlign: "right", paddingRight: 8 },
  itemName: { fontFamily: "Helvetica-Bold", marginBottom: 2 },
  itemDetails: { color: MUTED, fontSize: 8.75 },
  thumb: {
    width: 38,
    height: 38,
    marginRight: 8,
    objectFit: "contain",
    borderWidth: 0.5,
    borderColor: RULE,
  },
  detailHead: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    marginTop: 3,
    color: INK,
  },
  subRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  // Totals
  totals: { marginTop: 6, marginLeft: "auto", width: 260 },
  totalRow: { flexDirection: "row", paddingVertical: 4 },
  totalLabel: { flex: 1, textAlign: "right", paddingRight: 14 },
  totalValue: { width: 92, textAlign: "right", paddingRight: 8 },
  grand: {
    flexDirection: "row",
    backgroundColor: SOFT,
    paddingVertical: 7,
    marginTop: 3,
  },
  words: { flexDirection: "row", marginTop: 7, marginLeft: "auto", width: 300 },
  // Text sections
  section: { marginTop: 18 },
  sectionTitle: { fontSize: 10.5, marginBottom: 6 },
  termHead: { fontFamily: "Helvetica-Bold", marginTop: 4 },
  quick: { flexDirection: "row", marginTop: 2 },
  quickLabel: { width: 90, color: MUTED },
  // Sign-off
  sign: { marginTop: 24 },
  /** Trimmed signature image: at most 40pt tall, left-aligned above the name. */
  signature: {
    height: 40,
    maxWidth: 150,
    objectFit: "contain",
    objectPosition: "left",
    marginBottom: 4,
  },
});

/* ------------------------------------------------------------ letterhead */

/** Faded logo behind the page, maroon bar down the left, stripes along the bottom, logo top right. */
function Letterhead() {
  return (
    <View
      fixed
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <Image
        src={`data:image/png;base64,${WATERMARK_PNG_BASE64}`}
        style={{
          position: "absolute",
          width: 390,
          height: 390 * WATERMARK_RATIO,
          left: (PAGE_W - 390) / 2 + 10,
          top: (PAGE_H - 390 * WATERMARK_RATIO) / 2 + 20,
        }}
      />
      <Svg
        width={PAGE_W}
        height={PAGE_H}
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        {/* side bar */}
        <Polygon points="0,108 15,118 15,712 0,722" fill={BRAND} />
        {/* bottom stripes with two light cuts */}
        <Polygon
          points={`0,812 ${PAGE_W},812 ${PAGE_W},824 0,824`}
          fill={BRAND}
        />
        <Polygon
          points={`0,824 ${PAGE_W},824 ${PAGE_W},${PAGE_H} 0,${PAGE_H}`}
          fill={ACCENT}
        />
        <Polygon points="452,824 466,812 474,812 460,824" fill="#ffffff" />
        <Polygon
          points={`124,${PAGE_H} 140,824 147,824 131,${PAGE_H}`}
          fill="#ffffff"
        />
      </Svg>
      <Image
        src={`data:image/png;base64,${LOGO_PNG_BASE64}`}
        style={{ position: "absolute", top: 20, right: 38, width: 84 }}
      />
    </View>
  );
}

/* --------------------------------------------------------------- helpers */

/** Terms text: a short line ending in ":" is a heading, the rest are paragraphs. */
function TermsText({
  text,
  headStyle = s.termHead,
}: {
  text: string;
  headStyle?: (typeof s)["termHead"];
}) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return (
    <View>
      {lines.map((line, i) =>
        /:$/.test(line) && line.length <= 80 ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <Text key={i} style={headStyle} minPresenceAhead={24}>
            {line}
          </Text>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <Text key={i}>{line}</Text>
        ),
      )}
    </View>
  );
}

/** Address text to lines, as typed (long lines wrap on their own). */
const addressLines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

const qty = (n: number) => n.toFixed(2);

type Item = QuotationDoc["items"][number];

const splitLines = (text: string | null) =>
  (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s•\-–*]+/, "").trim())
    .filter(Boolean);

/** Rough height of a line item, to let very long ones break across pages. */
const lineCount = (item: Item) =>
  splitLines(item.highlights).length +
  splitLines(item.inTheBox).length +
  splitLines(item.details).length +
  6;

/**
 * Under the item name, in this order: highlights, in the box, model, brand, country of
 * origin, then anything else. Empty parts are left out.
 */
function ItemDetails({
  item,
  modern = false,
}: {
  item: Item;
  /** Quotation layout: highlights without a heading, "Includes", origin in its own column. */
  modern?: boolean;
}) {
  const highlights = splitLines(item.highlights);
  const inTheBox = splitLines(item.inTheBox);
  const facts = (
    [
      ["Model No", item.model],
      ["Brand", item.brand],
      ...(modern ? [] : [["Country of Origin", item.origin]]),
    ] as [string, string | null][]
  ).filter(([, v]) => v);
  return (
    <View style={s.itemDetails}>
      {highlights.length ? (
        <>
          {modern ? null : <Text style={s.detailHead}>Highlights</Text>}
          {highlights.map((h, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            <Text key={i}>• {h}</Text>
          ))}
        </>
      ) : null}
      {inTheBox.length ? (
        <>
          <Text style={[s.detailHead, modern ? { marginTop: 4 } : {}]}>
            {modern ? "Includes" : "In the Box"}
          </Text>
          {inTheBox.map((h, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            <Text key={i}>• {h}</Text>
          ))}
        </>
      ) : null}
      {facts.length ? (
        <View
          style={{ marginTop: highlights.length || inTheBox.length ? 3 : 0 }}
        >
          {facts.map(([label, value]) => (
            <Text
              key={label}
              // Quotations: model and brand stand out, in bold dark ink
              style={modern ? { fontFamily: "Helvetica-Bold", color: INK } : {}}
            >
              {label}: {value}
            </Text>
          ))}
        </View>
      ) : null}
      {item.details ? (
        <Text style={{ marginTop: facts.length ? 2 : 0 }}>{item.details}</Text>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------- document */

function DocumentPdf({ q, style }: { q: PrintDoc; style: QuotationPdfStyle }) {
  const letterhead = style === "letterhead";
  const pagePadding = letterhead
    ? { paddingTop: 92, paddingBottom: 62, paddingLeft: 46, paddingRight: 40 }
    : {
        paddingTop: Math.max(20, q.pad.topMm * MM),
        paddingBottom: Math.max(28, q.pad.bottomMm * MM),
        paddingLeft: 46,
        paddingRight: 40,
      };

  const itemCount = q.items.reduce((n, i) => n + i.quantity, 0);
  const taxed = q.vatAmount > 0 || q.aitAmount > 0;
  // When only some lines carry VAT/AIT, say what it was worked out on
  const { taxBase } = quotationTotals(q.items, {
    discount: q.discount,
    deliveryFee: 0,
    vatPercent: 0,
    aitPercent: 0,
  });
  const taxNote =
    taxBase !== q.subtotal - q.discount ? ` on ${money2(taxBase)}` : "";
  const adjusted = q.discount > 0 || q.deliveryFee > 0;
  const beforeTax = q.subtotal - q.discount + q.deliveryFee;
  const quickTerms = q.quick.filter(([, v]) => v);
  const dates = q.dates;

  return (
    <Document
      title={`${q.kind} ${q.number}`}
      author={q.seller.name}
      subject={q.subject ?? `${q.kind} for ${q.to.company || q.to.name}`}
      creator={q.seller.name}
      producer={q.seller.name}
    >
      <Page size="A4" style={[s.page, pagePadding]}>
        {letterhead ? <Letterhead /> : null}

        {/* Seller and title */}
        <View style={s.head}>
          {letterhead ? (
            <View style={{ maxWidth: 280 }}>
              <Text style={s.sellerName}>{q.seller.name}</Text>
              {addressLines(q.seller.address).map((line) => (
                <Text key={line}>{line}</Text>
              ))}
              <Text>{q.seller.website}</Text>
              {q.seller.tradeLicence ? (
                <Text style={s.muted}>
                  Trade licence / BIN: {q.seller.tradeLicence}
                </Text>
              ) : null}
            </View>
          ) : (
            <View />
          )}
          <View style={s.titleBox}>
            <Text style={s.title}>{q.kind.toUpperCase()}</Text>
            <Text style={s.number}># {q.number}</Text>
          </View>
        </View>

        {/* Customer and dates */}
        <View style={s.forRow}>
          <View style={{ maxWidth: 290 }}>
            <Text style={s.forLabel}>{q.forLabel}</Text>
            <Text style={s.forName}>{q.to.company || q.to.name}</Text>
            {addressLines(q.to.address ?? "").map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              <Text key={i}>{line}</Text>
            ))}
            {q.to.company && !q.attention ? <Text>{q.to.name}</Text> : null}
            <Text style={s.muted}>
              {[q.to.phone, q.to.email].filter(Boolean).join("  ·  ")}
            </Text>
          </View>
          <View style={s.dates}>
            {dates.map(([label, value]) => (
              <View key={label} style={s.dateRow}>
                <Text style={s.dateLabel}>{label}</Text>
                <Text style={s.dateValue}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        {q.subject ? (
          <View style={s.subject}>
            <Text>Subject :</Text>
            <Text style={{ marginTop: 3 }}>{q.subject}</Text>
          </View>
        ) : null}
        {q.attention ? (
          <Text style={s.attention}>Kind Attention: {q.attention}</Text>
        ) : null}

        {/* Lines */}
        <View style={s.table}>
          <View style={s.tHead}>
            <Text style={s.cNo}>#</Text>
            <Text style={s.cDesc}>Item &amp; Description</Text>
            <Text style={s.cQty}>Qty</Text>
            <Text style={s.cUnit}>Unit Price</Text>
            <Text style={s.cAmt}>Total Price</Text>
          </View>
          {q.items.map((item, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            <View key={i} style={s.tRow} wrap={lineCount(item) > 45}>
              <Text style={s.cNo}>{i + 1}</Text>
              <View style={[s.cDesc, { flexDirection: "row" }]}>
                {item.imageUrl ? (
                  <Image src={pdfThumbUrl(item.imageUrl)} style={s.thumb} />
                ) : null}
                <View style={{ flex: 1 }}>
                  <Text style={s.itemName}>{item.name}</Text>
                  <ItemDetails item={item} />
                </View>
              </View>
              <Text style={s.cQty}>
                {qty(item.quantity)}
                {item.unit ? `\n${item.unit}` : ""}
              </Text>
              <Text style={s.cUnit}>{money2(item.unitPrice)}</Text>
              <Text style={s.cAmt}>{money2(item.lineTotal)}</Text>
            </View>
          ))}
          <View style={s.subRow} wrap={false}>
            <Text>
              Items in Total <Text style={s.muted}>{qty(itemCount)}</Text>
            </Text>
            <View style={{ flexDirection: "row" }}>
              <Text style={{ paddingRight: 30 }}>Sub Total Price BDT</Text>
              <Text style={{ width: 82, textAlign: "right", paddingRight: 4 }}>
                {money2(q.subtotal)}
              </Text>
            </View>
          </View>
        </View>

        {/* Totals */}
        <View wrap={false}>
          <View style={s.totals}>
            {q.discount > 0 ? (
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>
                  Discount
                  {q.discountPercent
                    ? ` (${formatPercent(q.discountPercent)}%)`
                    : ""}
                </Text>
                <Text style={s.totalValue}>-{money2(q.discount)}</Text>
              </View>
            ) : null}
            {q.deliveryFee > 0 ? (
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>Delivery</Text>
                <Text style={s.totalValue}>{money2(q.deliveryFee)}</Text>
              </View>
            ) : null}
            {taxed || adjusted ? (
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>Total Price BDT</Text>
                <Text style={s.totalValue}>{money2(beforeTax)}</Text>
              </View>
            ) : null}
            {q.vatPercent > 0 ? (
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>
                  VAT ({formatPercent(q.vatPercent)}%{taxNote})
                </Text>
                <Text style={s.totalValue}>{money2(q.vatAmount)}</Text>
              </View>
            ) : null}
            {q.aitPercent > 0 ? (
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>
                  AIT ({formatPercent(q.aitPercent)}%{taxNote})
                </Text>
                <Text style={s.totalValue}>{money2(q.aitAmount)}</Text>
              </View>
            ) : null}
            {q.adjustment ? (
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>
                  {q.adjustmentLabel || "Adjustment"}
                </Text>
                <Text style={s.totalValue}>
                  {q.adjustment < 0 ? "-" : ""}
                  {money2(Math.abs(q.adjustment))}
                </Text>
              </View>
            ) : null}
            <View style={s.grand}>
              <Text style={[s.totalLabel, s.bold]}>Grand Total Price</Text>
              <Text style={[s.totalValue, s.bold, { width: 100 }]}>
                BDT {money2(q.total)}
              </Text>
            </View>
            {q.paid !== undefined ? (
              <>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>Payment Made (-)</Text>
                  <Text style={s.totalValue}>{money2(q.paid)}</Text>
                </View>
                <View style={s.grand}>
                  <Text style={[s.totalLabel, s.bold]}>Balance Due</Text>
                  <Text style={[s.totalValue, s.bold, { width: 100 }]}>
                    BDT {money2(Math.max(0, q.total - q.paid))}
                  </Text>
                </View>
              </>
            ) : null}
          </View>
          <View style={s.words}>
            <Text style={{ width: 82, textAlign: "right", paddingRight: 6 }}>
              Total In Words:
            </Text>
            <Text style={{ flex: 1, fontFamily: "Helvetica-BoldOblique" }}>
              {takaInWords(q.total)}
            </Text>
          </View>
        </View>

        {q.notes ? (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Notes</Text>
            <Text>{q.notes}</Text>
          </View>
        ) : null}

        {quickTerms.length ? (
          <View style={s.section} wrap={false}>
            {quickTerms.map(([label, value]) => (
              <View key={label} style={s.quick}>
                <Text style={s.quickLabel}>{label}</Text>
                <Text style={{ flex: 1 }}>{value}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {q.terms ? (
          <View style={s.section}>
            <Text style={s.sectionTitle} minPresenceAhead={40}>
              Terms &amp; Conditions
            </Text>
            <TermsText text={q.terms} />
          </View>
        ) : null}

        {/* Sign-off */}
        <View style={s.sign} wrap={false}>
          <Text
            style={[s.bold, { marginBottom: q.signer?.signatureUrl ? 4 : 12 }]}
          >
            With Best Regards,
          </Text>
          {q.signer?.signatureUrl ? (
            <Image src={q.signer.signatureUrl} style={s.signature} />
          ) : null}
          <Text style={s.bold}>{q.signer?.name ?? "Sales team"}</Text>
          {q.signer?.designation ? (
            <Text style={s.bold}>{q.signer.designation}</Text>
          ) : null}
          <Text style={s.bold}>
            Contact No.: {q.signer?.phone || q.seller.phone}
          </Text>
          <Text style={s.bold}>Email: {q.signer?.email || q.seller.email}</Text>
          {q.closing ? (
            <Text style={{ marginTop: 14 }}>{q.closing}</Text>
          ) : null}
        </View>
      </Page>
    </Document>
  );
}

/** Any priced document (quotation, invoice) as a PDF. */
export function renderDocumentPdf(
  d: PrintDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<DocumentPdf q={d} style={style} />);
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
  return renderToBuffer(
    <QuotationPdf q={quotationPrintDoc(q)} style={style} />,
  );
}

/* ------------------------------------------------- quotation (modern) */
// Sits inside the letterhead: the uploaded artwork (or the built-in drawing) carries the
// logo, side bar and contact footer, so the page itself only adds the title beside the
// logo, a light summary strip, hairline table rules, the grand total as the single maroon
// block, and page numbers above the footer. "Pad" leaves the letterhead out and keeps the
// same layout, for paper with it already printed. The clear space at the top and bottom
// comes from Settings (pad margins).

const LINE = "#e6e0de";
const TINT = "#f8f4f3";
const SOFT_INK = "#454545";
/** Clear of the letterhead's side bar on the left. */
const QPAD_LEFT = 52;
const QPAD_RIGHT = 40;

const qs = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    color: INK,
    lineHeight: 1.4,
  },
  label: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.8,
    letterSpacing: 1,
    color: MUTED,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  // Title, beside the letterhead's logo
  titleBlock: { position: "absolute", left: QPAD_LEFT, top: 40 },
  title: { fontSize: 24, letterSpacing: 4, color: BRAND, lineHeight: 1 },
  titleRule: { width: 34, height: 2, backgroundColor: ACCENT, marginTop: 7 },
  number: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10.5,
    letterSpacing: 0.5,
    marginTop: 6,
  },
  continued: {
    position: "absolute",
    left: QPAD_LEFT,
    right: QPAD_RIGHT,
    fontFamily: "Helvetica-Bold",
    fontSize: 7,
    letterSpacing: 1.2,
    color: BRAND,
  },
  // Summary strip
  meta: {
    flexDirection: "row",
    backgroundColor: TINT,
    borderRadius: 4,
    paddingVertical: 9,
  },
  metaCell: { flex: 1, paddingHorizontal: 12 },
  metaRule: { borderLeftWidth: 0.75, borderLeftColor: LINE },
  metaValue: { fontFamily: "Helvetica-Bold", fontSize: 9.5 },
  // Parties
  parties: { flexDirection: "row", marginTop: 20 },
  party: { flex: 1, paddingRight: 24 },
  contact: { width: 190 },
  contactLine: { flexDirection: "row", alignItems: "center", marginTop: 2 },
  contactIcon: { width: 8.5, height: 8.5, marginRight: 5 },
  partyName: { fontFamily: "Helvetica-Bold", fontSize: 11.5, marginBottom: 2 },
  quiet: { color: MUTED },
  attn: {
    flexDirection: "row",
    marginTop: 18,
    backgroundColor: "#fdf5e6",
    borderLeftWidth: 3,
    borderLeftColor: ACCENT,
    borderRadius: 3,
    paddingVertical: 9,
    paddingLeft: 12,
    paddingRight: 12,
  },
  attnCell: { flex: 1 },
  attnSide: { width: 180, paddingRight: 12 },
  attnName: { fontFamily: "Helvetica-Bold", fontSize: 11 },
  subjectText: { fontFamily: "Helvetica-Bold", fontSize: 10 },
  // Table
  table: { marginTop: 20 },
  // Header: a tinted band, every label centred top to bottom (one or two lines)
  tHead: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 26,
    backgroundColor: TINT,
    borderBottomWidth: 1.2,
    borderBottomColor: BRAND,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  th: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.8,
    letterSpacing: 0.8,
    lineHeight: 1.3,
    color: BRAND,
    textTransform: "uppercase",
  },
  // Rows share the header's side padding, so every column lines up
  tRow: {
    flexDirection: "row",
    borderBottomWidth: 0.6,
    borderBottomColor: LINE,
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  cNo: { width: 22 },
  cDesc: { flex: 1, paddingRight: 10 },
  cOrigin: { width: 62, textAlign: "center" },
  cQty: { width: 34, textAlign: "center" },
  cUnit: { width: 74, textAlign: "right" },
  cAmt: { width: 78, textAlign: "right" },
  itemName: { fontFamily: "Helvetica-Bold", fontSize: 9.5, marginBottom: 2 },
  thumb: {
    width: 40,
    height: 40,
    marginRight: 10,
    objectFit: "contain",
    borderWidth: 0.5,
    borderColor: LINE,
    borderRadius: 3,
  },
  unit: { fontSize: 7.5, color: MUTED },
  // Words + totals
  summary: { flexDirection: "row", marginTop: 14 },
  words: { flex: 1, paddingRight: 28, paddingTop: 3, minWidth: 0 },
  wordsText: { fontFamily: "Helvetica-Oblique" },
  totals: { width: 236 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3.5,
  },
  grand: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: BRAND,
    color: "#ffffff",
    borderRadius: 3,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 6,
  },
  grandLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    letterSpacing: 0.8,
  },
  grandValue: { fontFamily: "Helvetica-Bold", fontSize: 12 },
  due: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BRAND,
    color: BRAND,
    borderRadius: 3,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginTop: 4,
  },
  // Terms
  quick: {
    flexDirection: "row",
    marginTop: 22,
    borderTopWidth: 0.6,
    borderBottomWidth: 0.6,
    borderColor: LINE,
    paddingVertical: 10,
  },
  quickCell: { flex: 1, paddingRight: 14 },
  section: { marginTop: 18 },
  body: { color: SOFT_INK },
  terms: { fontSize: 8.2, color: SOFT_INK, lineHeight: 1.5 },
  termHead: { fontFamily: "Helvetica-Bold", color: INK, marginTop: 5 },
  // Sign-off
  signName: { fontFamily: "Helvetica-Bold", fontSize: 10, marginTop: 2 },
  pageNo: {
    position: "absolute",
    left: QPAD_LEFT,
    right: QPAD_RIGHT,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.2,
    color: MUTED,
  },
});

/** Strips the trailing " :" and "#" the on-screen labels carry. */
const plainLabel = (label: string) => label.replace(/[\s:#]+$/, "");

/** "2", "2.5": no trailing zeros. */
const qtyShort = (n: number) =>
  Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "");

/** The letterhead behind every page: the uploaded artwork, else the built-in drawing. */
function LetterheadLayer({ image }: { image?: string | null }) {
  if (!image) return <Letterhead />;
  return (
    <View
      fixed
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <Image
        src={image}
        style={{ position: "absolute", width: PAGE_W, height: PAGE_H }}
      />
    </View>
  );
}

/** Small line icons (Lucide shapes) for the contact block. */
function ContactLine({ icon, text }: { icon: "phone" | "mail"; text: string }) {
  if (!text) return null;
  const stroke = { stroke: BRAND, strokeWidth: 2, fill: "none" } as const;
  return (
    <View style={qs.contactLine}>
      <Svg viewBox="0 0 24 24" style={qs.contactIcon}>
        {icon === "phone" ? (
          <>
            <Rect
              x="5"
              y="2"
              width="14"
              height="20"
              rx="2"
              ry="2"
              {...stroke}
            />
            <Path d="M12 18h.01" {...stroke} strokeLinecap="round" />
          </>
        ) : (
          <>
            <Rect
              x="2"
              y="4"
              width="20"
              height="16"
              rx="2"
              ry="2"
              {...stroke}
            />
            <Path d="M22 7l-10 6L2 7" {...stroke} strokeLinejoin="round" />
          </>
        )}
      </Svg>
      <Text style={qs.quiet}>{text}</Text>
    </View>
  );
}

function TotalLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={qs.totalRow}>
      <Text style={qs.quiet}>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}

function QuotationPdf({ q, style }: { q: PrintDoc; style: QuotationPdfStyle }) {
  const letterhead = style === "letterhead";
  // The letterhead's clear area, the same with or without the artwork
  const top = Math.max(20, q.pad.topMm * MM);
  const bottom = Math.max(28, q.pad.bottomMm * MM);
  const pagePadding = {
    paddingTop: top,
    paddingBottom: bottom,
    paddingLeft: QPAD_LEFT,
    paddingRight: QPAD_RIGHT,
  };
  // With room above the content, the title sits up beside the logo
  const titleUp = top >= 100;

  const itemCount = q.items.reduce((n, i) => n + i.quantity, 0);
  const { taxBase } = quotationTotals(q.items, {
    discount: q.discount,
    deliveryFee: 0,
    vatPercent: 0,
    aitPercent: 0,
  });
  const taxNote =
    taxBase !== q.subtotal - q.discount ? ` on ${money2(taxBase)}` : "";
  const taxed = q.vatAmount > 0 || q.aitAmount > 0;
  const adjusted = q.discount > 0 || q.deliveryFee > 0;
  const beforeTax = q.subtotal - q.discount + q.deliveryFee;
  const quickTerms = q.quick.filter(([, v]) => v);
  const seller = q.seller;
  const signer = q.signer;
  // "Mr. Ford Roy, Engineering Manager" → name, then the rest on its own line
  const [attnFirst, ...attnRest] = (q.attention ?? "").split(",");
  const attnName = attnFirst.trim();
  const attnRole = attnRest.join(",").trim();
  // The person named in Kind Attention isn't repeated under the company
  const sameName = (a: string, b: string) =>
    a.replace(/\W+/g, "").toLowerCase() === b.replace(/\W+/g, "").toLowerCase();
  const contactName =
    q.to.company && !(attnName && sameName(q.to.name, attnName))
      ? q.to.name
      : null;

  return (
    <Document
      title={`${q.kind} ${q.number}`}
      author={seller.name}
      subject={q.subject ?? `${q.kind} for ${q.to.company || q.to.name}`}
      creator={seller.name}
      producer={seller.name}
    >
      <Page size="A4" style={[qs.page, pagePadding]}>
        {letterhead ? <LetterheadLayer image={q.letterhead} /> : null}

        {/* Title: up beside the logo on page one; a quiet marker on later pages */}
        <View style={titleUp ? qs.titleBlock : { marginBottom: 18 }}>
          <Text style={qs.title}>{q.kind.toUpperCase()}</Text>
          <View style={qs.titleRule} />
          <Text style={qs.number}>{q.number}</Text>
        </View>
        {titleUp ? (
          <View fixed style={[qs.continued, { top: top - 28 }]}>
            <Text
              render={({ pageNumber }) =>
                pageNumber > 1
                  ? `${q.kind.toUpperCase()} ${q.number}  ·  CONTINUED`
                  : ""
              }
            />
          </View>
        ) : null}

        {/* Dates and references */}
        <View style={qs.meta}>
          {q.dates.map(([label, value], i) => (
            <View key={label} style={[qs.metaCell, i > 0 ? qs.metaRule : {}]}>
              <Text style={qs.label}>{plainLabel(label)}</Text>
              <Text style={qs.metaValue}>{value}</Text>
            </View>
          ))}
        </View>

        {/* Customer and our contact */}
        <View style={qs.parties}>
          <View style={qs.party}>
            <Text style={[qs.label, { color: BRAND }]}>{q.forLabel}</Text>
            <Text style={qs.partyName}>{q.to.company || q.to.name}</Text>
            {contactName ? <Text>{contactName}</Text> : null}
            {addressLines(q.to.address ?? "").map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              <Text key={i} style={qs.quiet}>
                {line}
              </Text>
            ))}
          </View>
          <View style={qs.contact}>
            <Text style={[qs.label, { color: BRAND }]}>SIRC Contacts</Text>
            <Text style={qs.partyName}>{signer?.name ?? "Sales team"}</Text>
            {signer?.designation ? <Text>{signer.designation}</Text> : null}
            <ContactLine icon="phone" text={signer?.phone || seller.phone} />
            <ContactLine icon="mail" text={signer?.email || seller.email} />
          </View>
        </View>

        {/* Kind Attention and the subject, set apart */}
        {q.attention || q.subject ? (
          <View style={qs.attn} wrap={false}>
            {q.attention ? (
              <View style={q.subject ? qs.attnSide : qs.attnCell}>
                <Text style={[qs.label, { color: BRAND }]}>Kind Attention</Text>
                <Text style={qs.attnName}>{attnName}</Text>
                {attnRole ? <Text style={qs.quiet}>{attnRole}</Text> : null}
              </View>
            ) : null}
            {q.subject ? (
              <View
                style={[
                  qs.attnCell,
                  q.attention
                    ? {
                        borderLeftWidth: 0.75,
                        borderLeftColor: "#ecd9b6",
                        paddingLeft: 14,
                      }
                    : {},
                ]}
              >
                <Text style={qs.label}>Subject</Text>
                <Text style={qs.subjectText}>{q.subject}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Lines; the header repeats on every page the table runs onto */}
        <View style={qs.table}>
          <View style={qs.tHead} fixed>
            <Text style={[qs.th, qs.cNo]}>#</Text>
            <Text style={[qs.th, qs.cDesc]}>Item &amp; description</Text>
            <Text style={[qs.th, qs.cOrigin]}>Country of{"\n"}origin</Text>
            <Text style={[qs.th, qs.cQty]}>Qty</Text>
            <Text style={[qs.th, qs.cUnit]}>Unit price</Text>
            <Text style={[qs.th, qs.cAmt]}>Amount</Text>
          </View>
          {q.items.map((item, i) => (
            <View
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              key={i}
              style={qs.tRow}
              wrap={lineCount(item) > 16}
              minPresenceAhead={60}
            >
              <Text style={[qs.cNo, qs.quiet]}>
                {String(i + 1).padStart(2, "0")}
              </Text>
              <View style={[qs.cDesc, { flexDirection: "row" }]}>
                {item.imageUrl ? (
                  <Image src={pdfThumbUrl(item.imageUrl)} style={qs.thumb} />
                ) : null}
                <View style={{ flex: 1 }}>
                  <Text style={qs.itemName}>{item.name}</Text>
                  <ItemDetails item={item} modern />
                </View>
              </View>
              <Text style={qs.cOrigin}>{item.origin?.trim() || "BD"}</Text>
              <View style={qs.cQty}>
                <Text>{qtyShort(item.quantity)}</Text>
                {item.unit ? <Text style={qs.unit}>{item.unit}</Text> : null}
              </View>
              <Text style={qs.cUnit}>{money2(item.unitPrice)}</Text>
              <Text style={[qs.cAmt, s.bold]}>{money2(item.lineTotal)}</Text>
            </View>
          ))}
        </View>

        {/* Amount in words and totals */}
        <View style={qs.summary} wrap={false}>
          <View style={qs.words}>
            <Text style={qs.label}>Amount in words</Text>
            <Text style={qs.wordsText}>{takaInWords(q.total)}</Text>
            <Text style={[qs.quiet, { marginTop: 8, fontSize: 8 }]}>
              {q.items.length} item{q.items.length === 1 ? "" : "s"} ·{" "}
              {qtyShort(itemCount)} unit{itemCount === 1 ? "" : "s"} · prices in
              BDT
            </Text>
          </View>
          <View style={qs.totals}>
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
            <View style={qs.grand}>
              <Text style={qs.grandLabel}>GRAND TOTAL</Text>
              <Text style={qs.grandValue}>BDT {money2(q.total)}</Text>
            </View>
            {q.paid !== undefined ? (
              <>
                <View style={{ marginTop: 4 }}>
                  <TotalLine label="Payment made" value={money2(q.paid)} />
                </View>
                <View style={qs.due}>
                  <Text style={qs.grandLabel}>BALANCE DUE</Text>
                  <Text style={qs.grandValue}>
                    BDT {money2(Math.max(0, q.total - q.paid))}
                  </Text>
                </View>
              </>
            ) : null}
          </View>
        </View>

        {quickTerms.length ? (
          <View style={qs.quick} wrap={false}>
            {quickTerms.map(([label, value], i) => (
              <View
                key={label}
                style={[
                  qs.quickCell,
                  i > 0 ? { ...qs.metaRule, paddingLeft: 12 } : {},
                ]}
              >
                <Text style={qs.label}>{label}</Text>
                <Text>{value}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {q.notes ? (
          <View style={qs.section}>
            <Text style={qs.label}>Notes</Text>
            <Text style={qs.body}>{q.notes}</Text>
          </View>
        ) : null}

        {q.terms ? (
          <View style={qs.section}>
            <Text style={qs.label} minPresenceAhead={40}>
              Terms &amp; conditions
            </Text>
            <View style={qs.terms}>
              <TermsText text={q.terms} headStyle={qs.termHead} />
            </View>
          </View>
        ) : null}

        {/* Sign-off */}
        {q.closing ? (
          <Text style={[qs.body, { marginTop: 22 }]}>{q.closing}</Text>
        ) : null}
        <View style={{ marginTop: q.closing ? 12 : 26 }} wrap={false}>
          <Text style={{ marginBottom: signer?.signatureUrl ? 4 : 22 }}>
            With best regards,
          </Text>
          {signer?.signatureUrl ? (
            <Image src={signer.signatureUrl} style={s.signature} />
          ) : null}
          <View
            style={{
              width: 170,
              borderTopWidth: 0.6,
              borderTopColor: RULE,
              paddingTop: 2,
            }}
          >
            <Text style={qs.signName}>{signer?.name ?? "Sales team"}</Text>
            {signer?.designation ? (
              <Text style={qs.quiet}>{signer.designation}</Text>
            ) : null}
            <Text style={qs.quiet}>{seller.name}</Text>
          </View>
        </View>

        {/* Page numbers, just above the letterhead's footer */}
        <View
          fixed
          style={[qs.pageNo, { top: PAGE_H - Math.max(14, bottom - 22) - 10 }]}
        >
          <Text>
            {q.kind} {q.number}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

/* --------------------------------------------------------- money receipt */

function ReceiptPdf({ r, style }: { r: ReceiptDoc; style: QuotationPdfStyle }) {
  const letterhead = style === "letterhead";
  const pagePadding = letterhead
    ? { paddingTop: 92, paddingBottom: 62, paddingLeft: 46, paddingRight: 40 }
    : {
        paddingTop: Math.max(20, r.pad.topMm * MM),
        paddingBottom: Math.max(28, r.pad.bottomMm * MM),
        paddingLeft: 46,
        paddingRight: 40,
      };
  const facts: [string, string][] = [
    ["Payment Date :", formatDay(r.date)],
    ["Payment Mode :", r.mode],
    ...(r.reference ? [["Reference# :", r.reference] as [string, string]] : []),
  ];
  return (
    <Document
      title={`Money Receipt ${r.number}`}
      author={r.seller.name}
      subject={`Payment from ${r.from.company || r.from.name}`}
      creator={r.seller.name}
      producer={r.seller.name}
    >
      <Page size="A4" style={[s.page, pagePadding]}>
        {letterhead ? <Letterhead /> : null}

        <View style={s.head}>
          {letterhead ? (
            <View style={{ maxWidth: 280 }}>
              <Text style={s.sellerName}>{r.seller.name}</Text>
              {addressLines(r.seller.address).map((line) => (
                <Text key={line}>{line}</Text>
              ))}
              <Text>{r.seller.website}</Text>
            </View>
          ) : (
            <View />
          )}
          <View style={s.titleBox}>
            <Text style={[s.title, { fontSize: 24 }]}>MONEY RECEIPT</Text>
            <Text style={s.number}># {r.number}</Text>
          </View>
        </View>

        <View style={s.forRow}>
          <View style={{ maxWidth: 290 }}>
            <Text style={s.forLabel}>Received From</Text>
            <Text style={s.forName}>{r.from.company || r.from.name}</Text>
            {addressLines(r.from.address ?? "").map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              <Text key={i}>{line}</Text>
            ))}
            {r.from.company ? <Text>{r.from.name}</Text> : null}
            <Text style={s.muted}>
              {[r.from.phone, r.from.email].filter(Boolean).join("  ·  ")}
            </Text>
          </View>
          <View style={s.dates}>
            {facts.map(([label, value]) => (
              <View key={label} style={s.dateRow}>
                <Text style={s.dateLabel}>{label}</Text>
                <Text style={s.dateValue}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View
          style={{
            marginTop: 22,
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: BRAND,
            color: "#ffffff",
            paddingVertical: 12,
            paddingHorizontal: 14,
          }}
        >
          <Text style={{ flex: 1, fontSize: 10.5 }}>Amount Received</Text>
          <Text style={[s.bold, { fontSize: 16 }]}>BDT {money2(r.amount)}</Text>
        </View>
        <View style={[s.words, { width: "100%", marginTop: 8 }]}>
          <Text style={{ width: 82 }}>In Words:</Text>
          <Text style={{ flex: 1, fontFamily: "Helvetica-BoldOblique" }}>
            {takaInWords(r.amount)}
          </Text>
        </View>
        {r.bankCharges > 0 ? (
          <Text style={[s.muted, { marginTop: 4 }]}>
            Bank charges deducted: BDT {money2(r.bankCharges)}
          </Text>
        ) : null}

        {r.allocations.length ? (
          <View style={s.table}>
            <Text style={[s.sectionTitle, { marginBottom: 4 }]}>
              Payment For
            </Text>
            <View style={s.tHead}>
              <Text style={[s.cDesc, { paddingLeft: 8 }]}>Invoice Number</Text>
              <Text style={{ width: 90 }}>Invoice Date</Text>
              <Text
                style={{ width: 100, textAlign: "right", paddingRight: 14 }}
              >
                Invoice Amount
              </Text>
              <Text style={s.cAmt}>Payment Amount</Text>
            </View>
            {r.allocations.map((a) => (
              <View key={a.invoiceId} style={s.tRow} wrap={false}>
                <Text style={[s.cDesc, { paddingLeft: 8 }]}>
                  {a.invoiceNumber}
                </Text>
                <Text style={{ width: 90 }}>{formatDay(a.invoiceDate)}</Text>
                <Text
                  style={{ width: 100, textAlign: "right", paddingRight: 14 }}
                >
                  {money2(a.invoiceTotal)}
                </Text>
                <Text style={s.cAmt}>{money2(a.amount)}</Text>
              </View>
            ))}
            {r.unused > 0 ? (
              <View style={s.tRow} wrap={false}>
                <Text style={[s.cDesc, { paddingLeft: 8 }]}>
                  Advance (not yet applied to an invoice)
                </Text>
                <Text style={s.cAmt}>{money2(r.unused)}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <Text style={{ marginTop: 14 }}>
            Received as an advance, to be adjusted against future invoices.
          </Text>
        )}

        {r.notes ? (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Notes</Text>
            <Text>{r.notes}</Text>
          </View>
        ) : null}

        <View
          style={[
            s.sign,
            { flexDirection: "row", justifyContent: "space-between" },
          ]}
          wrap={false}
        >
          <View>
            <Text
              style={[
                s.bold,
                { marginBottom: r.receivedBy?.signatureUrl ? 4 : 26 },
              ]}
            >
              Received by,
            </Text>
            {r.receivedBy?.signatureUrl ? (
              <Image src={r.receivedBy.signatureUrl} style={s.signature} />
            ) : null}
            <Text style={s.bold}>{r.receivedBy?.name ?? r.seller.name}</Text>
            {r.receivedBy?.designation ? (
              <Text>{r.receivedBy.designation}</Text>
            ) : null}
            {r.receivedBy?.phone ? (
              <Text>Contact No.: {r.receivedBy.phone}</Text>
            ) : null}
          </View>
          <View style={{ width: 170, alignItems: "center" }}>
            <View
              style={{
                borderTopWidth: 0.75,
                borderTopColor: INK,
                width: "100%",
                marginTop: 40,
              }}
            />
            <Text style={{ marginTop: 3 }}>Authorised Signature</Text>
          </View>
        </View>
        {r.receiptNote ? (
          <Text style={[s.muted, { marginTop: 18, fontSize: 8.5 }]}>
            {r.receiptNote}
          </Text>
        ) : null}
      </Page>
    </Document>
  );
}

export function renderReceiptPdf(
  r: ReceiptDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<ReceiptPdf r={r} style={style} />);
}

/* ------------------------------------------------------------- challan */

/** Delivery challan: what left with this delivery, no prices. Two signature blocks. */
function DeliveryPdf({
  d,
  style,
}: {
  d: DeliveryDoc;
  style: QuotationPdfStyle;
}) {
  const letterhead = style === "letterhead";
  const pagePadding = letterhead
    ? { paddingTop: 92, paddingBottom: 62, paddingLeft: 46, paddingRight: 40 }
    : {
        paddingTop: Math.max(20, d.pad.topMm * MM),
        paddingBottom: Math.max(28, d.pad.bottomMm * MM),
        paddingLeft: 46,
        paddingRight: 40,
      };
  const facts: [string, string][] = [
    ["Challan Date :", formatDay(d.date)],
    ["Sales Order# :", d.orderNumber],
    ...(d.quotation
      ? [["Quotation# :", d.quotation.number] as [string, string]]
      : []),
    ...(d.method ? [["Delivery By :", d.method] as [string, string]] : []),
    ...(d.trackingRef
      ? [["Ref / Vehicle# :", d.trackingRef] as [string, string]]
      : []),
  ];
  return (
    <Document
      title={`Delivery Challan ${d.number}`}
      author={d.seller.name}
      subject={`Delivery to ${d.shipTo.company || d.shipTo.name}`}
      creator={d.seller.name}
      producer={d.seller.name}
    >
      <Page size="A4" style={[s.page, pagePadding]}>
        {letterhead ? <Letterhead /> : null}

        <View style={s.head}>
          {letterhead ? (
            <View style={{ maxWidth: 280 }}>
              <Text style={s.sellerName}>{d.seller.name}</Text>
              {addressLines(d.seller.address).map((line) => (
                <Text key={line}>{line}</Text>
              ))}
              <Text>{d.seller.website}</Text>
            </View>
          ) : (
            <View />
          )}
          <View style={s.titleBox}>
            <Text style={[s.title, { fontSize: 22 }]}>DELIVERY CHALLAN</Text>
            <Text style={s.number}># {d.number}</Text>
          </View>
        </View>

        <View style={s.forRow}>
          <View style={{ maxWidth: 270 }}>
            <Text style={s.forLabel}>Deliver To</Text>
            <Text style={s.forName}>{d.shipTo.company || d.shipTo.name}</Text>
            {d.shipTo.company ? <Text>Attn: {d.shipTo.name}</Text> : null}
            {addressLines(d.shipTo.address).map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              <Text key={i}>{line}</Text>
            ))}
            <Text style={s.muted}>{d.shipTo.phone}</Text>
          </View>
          <View style={[s.dates, { width: 230 }]}>
            {facts.map(([label, value]) => (
              <View key={label} style={s.dateRow}>
                <Text style={s.dateLabel}>{label}</Text>
                <Text style={[s.dateValue, { width: 108 }]}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={s.table}>
          <View style={s.tHead} fixed>
            <Text style={s.cNo}>#</Text>
            <Text style={s.cDesc}>Item &amp; Description</Text>
            <Text style={{ width: 70, textAlign: "right", paddingRight: 8 }}>
              Qty
            </Text>
          </View>
          {d.items.map((item, i) => (
            <View key={item.id} style={s.tRow} wrap={false}>
              <Text style={s.cNo}>{i + 1}</Text>
              <View style={s.cDesc}>
                <Text style={s.itemName}>{item.name}</Text>
                {item.brand || item.model ? (
                  <Text style={s.itemDetails}>
                    {[
                      item.brand && `Brand: ${item.brand}`,
                      item.model && `Model: ${item.model}`,
                    ]
                      .filter(Boolean)
                      .join("   ")}
                  </Text>
                ) : null}
                {item.serials.length ? (
                  <Text style={[s.itemDetails, { marginTop: 2 }]}>
                    S/N: {item.serials.join(", ")}
                  </Text>
                ) : null}
              </View>
              <Text style={{ width: 70, textAlign: "right", paddingRight: 8 }}>
                {item.quantity} {item.unit ?? ""}
              </Text>
            </View>
          ))}
          <View style={[s.subRow, { justifyContent: "flex-end" }]}>
            <Text style={s.bold}>Total quantity: {d.units}</Text>
          </View>
        </View>

        {d.notes ? (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Notes</Text>
            <Text>{d.notes}</Text>
          </View>
        ) : null}

        <View style={[s.sign, { marginTop: 34 }]} wrap={false}>
          {d.deliveryNote ? (
            <Text style={[s.muted, { marginBottom: 30 }]}>
              {d.deliveryNote}
            </Text>
          ) : null}
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <View style={{ width: 190 }}>
              {d.preparedBy?.signatureUrl ? (
                <Image src={d.preparedBy.signatureUrl} style={s.signature} />
              ) : (
                <View style={{ height: 40 }} />
              )}
              <View
                style={{
                  borderTopWidth: 0.75,
                  borderTopColor: INK,
                  width: "100%",
                }}
              />
              <Text style={[s.bold, { marginTop: 3 }]}>
                For {d.seller.name}
              </Text>
              {d.preparedBy ? (
                <Text>
                  {d.preparedBy.name}
                  {d.preparedBy.designation
                    ? `, ${d.preparedBy.designation}`
                    : ""}
                </Text>
              ) : null}
            </View>
            <View style={{ width: 190 }}>
              <View style={{ height: 40 }} />
              <View
                style={{
                  borderTopWidth: 0.75,
                  borderTopColor: INK,
                  width: "100%",
                }}
              />
              <Text style={[s.bold, { marginTop: 3 }]}>
                Received by (name, signature &amp; seal)
              </Text>
              <Text style={s.muted}>Date:</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export function renderDeliveryPdf(
  d: DeliveryDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<DeliveryPdf d={d} style={style} />);
}

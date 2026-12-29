// src/lib/documents/pdf/styles.ts
// Colours, sizes and text styles of our printed documents.
import "server-only";
import { StyleSheet } from "@react-pdf/renderer";

export const BRAND = "#962926";

export const ACCENT = "#f0a32f";

export const INK = "#222222";

const MUTED = "#555555";

const RULE = "#c9c9c9";

const LINE = "#e6e0de";

const TINT = "#f8f4f3";

const SOFT_INK = "#454545";

export const PAGE_W = 595.28;

export const PAGE_H = 841.89;

export const MM = 2.8346;

/** Clear of the letterhead's side bar on the left. */
export const PAD_LEFT = 52;

export const PAD_RIGHT = 40;

export const s = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    color: INK,
    lineHeight: 1.4,
  },
  bold: { fontFamily: "Helvetica-Bold" },
  itemDetails: { color: MUTED, fontSize: 8.75 },
  detailHead: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    marginTop: 4,
    color: INK,
  },
  /** Trimmed signature image: at most 40pt tall, left-aligned above the name. */
  signature: {
    height: 40,
    maxWidth: 150,
    objectFit: "contain",
    objectPosition: "left",
    marginBottom: 4,
  },
  signLine: {
    borderTopWidth: 0.6,
    borderTopColor: RULE,
    paddingTop: 2,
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
  titleBlock: { position: "absolute", left: PAD_LEFT, top: 40 },
  title: { fontSize: 24, letterSpacing: 4, color: BRAND, lineHeight: 1 },
  titleOver: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    letterSpacing: 2.4,
    color: MUTED,
    lineHeight: 1,
    marginBottom: 6,
  },
  titleRule: { width: 34, height: 2, backgroundColor: ACCENT, marginTop: 7 },
  number: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10.5,
    letterSpacing: 0.5,
    marginTop: 6,
  },
  continued: {
    position: "absolute",
    left: PAD_LEFT,
    right: PAD_RIGHT,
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
    position: "absolute",
    left: 0,
    top: 0,
    width: 40,
    height: 40,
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
  // Money receipt
  received: {
    flexDirection: "row",
    alignItems: "stretch",
    marginTop: 20,
    borderWidth: 0.75,
    borderColor: LINE,
    borderRadius: 4,
  },
  receivedWords: { flex: 1, paddingVertical: 12, paddingHorizontal: 14 },
  receivedAmount: {
    width: 210,
    justifyContent: "center",
    alignItems: "flex-end",
    backgroundColor: BRAND,
    color: "#ffffff",
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  cDate: { width: 90 },
  cMoney: { width: 104, textAlign: "right" },
  // Delivery challan
  cCount: { width: 80, textAlign: "right" },
  countRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  attnRule: {
    borderLeftWidth: 0.75,
    borderLeftColor: "#ecd9b6",
    paddingLeft: 14,
  },
  // Warranty certificate
  detailName: { width: 104, color: MUTED },
  detailValue: { flex: 1, fontFamily: "Helvetica-Bold" },
  void: {
    position: "absolute",
    top: 330,
    left: 110,
    fontFamily: "Helvetica-Bold",
    fontSize: 130,
    letterSpacing: 14,
    lineHeight: 1,
    color: "#c62828",
    opacity: 0.16,
    transform: "rotate(-28deg)",
  },
  // Sign-off
  signRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 26,
  },
  signName: { fontFamily: "Helvetica-Bold", fontSize: 10, marginTop: 2 },
  pageNo: {
    position: "absolute",
    left: PAD_LEFT,
    right: PAD_RIGHT,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.2,
    color: MUTED,
  },
});
